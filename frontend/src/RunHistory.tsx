import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { captureRequestContext, readHistoryPage, requestContextMatches } from './api';
import { t, useLocale } from './i18n';
import type { RunPage, RunSummary } from './types';
import './RunHistory.css';

const RUN_STATUS_LABELS: Record<string, string> = { running: 'En cours', paused: 'En pause', stopped: 'Arrêté', completed: 'Terminé', interrupted: 'Interrompu', error: 'Erreur', idle: 'Prêt' };
const RUN_VERDICT_LABELS: Record<string, string> = { not_evaluated: 'Non évalué', pass: 'Conforme', fail: 'Non conforme' };
const CONTEXT_CHANGED = 'Le contexte de consultation a changé. Fermez puis rouvrez l’historique.';

export function RunHistory({ onClose, onExport }: { onClose: () => void; onExport: (path: string) => void }) {
  const { locale } = useLocale();
  const [context] = useState(captureRequestContext);
  const currentContext = requestContextMatches(context);
  const [filters, setFilters] = useState({ query: '', status: 'all', verdict: 'all' });
  const [navigation, setNavigation] = useState({ index: 0, refresh: 0 });
  const pageCursors = useRef<(string | null)[]>([null]);
  const [page, setPage] = useState<RunPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const sequence = useRef(0);
  const hasFilters = Boolean(filters.query || filters.status !== 'all' || filters.verdict !== 'all');
  const updateFilters = (change: Partial<typeof filters>) => {
    sequence.current++;
    setPage(null); setLoading(true); setError('');
    setFilters(current => ({ ...current, ...change }));
    pageCursors.current = [null];
    setNavigation(current => ({ index: 0, refresh: current.refresh + 1 }));
  };
  const refresh = () => {
    sequence.current++; setPage(null); setLoading(true); setError('');
    pageCursors.current = [null];
    setNavigation(current => ({ index: 0, refresh: current.refresh + 1 }));
  };
  useEffect(() => {
    const request = ++sequence.current;
    const controller = new AbortController();
    setPage(null); setError('');
    if (!currentContext) { setError(CONTEXT_CHANGED); setLoading(false); return () => controller.abort(); }
    setLoading(true);
    const query = new URLSearchParams({ limit: '50' });
    if (filters.query) query.set('q', filters.query);
    if (filters.status !== 'all') query.set('status', filters.status);
    if (filters.verdict !== 'all') query.set('verdict', filters.verdict);
    const cursor = pageCursors.current[navigation.index];
    if (cursor) query.set('cursor', cursor);
    void readHistoryPage<RunPage>(query, context, controller.signal).then(result => {
      if (controller.signal.aborted || request !== sequence.current) return;
      if (!requestContextMatches(context) || result.workspace_id !== context.workspaceId || result.project_id !== context.projectId || result.project_revision !== context.revision || (result.run_id ?? '') !== context.runId) throw new Error(CONTEXT_CHANGED);
      pageCursors.current[navigation.index] = result.page_cursor;
      setPage(result);
    }).catch(failure => {
      if (!controller.signal.aborted && request === sequence.current) setError(failure instanceof Error ? failure.message : String(failure));
    }).finally(() => {
      if (!controller.signal.aborted && request === sequence.current) setLoading(false);
    });
    return () => { controller.abort(); sequence.current++; };
  }, [context, currentContext, filters.query, filters.status, filters.verdict, navigation.index, navigation.refresh]);
  const turnPage = (index: number) => {
    sequence.current++; setPage(null); setLoading(true); setError('');
    if (index > navigation.index) pageCursors.current = [...pageCursors.current.slice(0, index), page!.next_cursor];
    setNavigation(current => ({ ...current, index }));
  };
  const date = (run: RunSummary) => run.started_at ? new Date(run.started_at).toLocaleString(locale === 'en' ? 'en-GB' : 'fr-CH', { timeZone: 'UTC' }) : '';
  const exportRun = (id: string, kind: string) => {
    if (!requestContextMatches(context)) { setPage(null); setError(CONTEXT_CHANGED); return; }
    onExport(`/runs/${encodeURIComponent(id)}/${kind}`);
  };
  const rows = currentContext ? page?.items ?? [] : [];
  return <div className="modal-backdrop"><section className="modal wide-modal run-history" role="dialog" aria-modal="true" aria-labelledby="runs-title">
    <div className="modal-heading"><h2 id="runs-title">{t('Essais enregistrés')}</h2><button className="icon-button" onClick={onClose} aria-label={t('Fermer l’historique')}><X size={18} /></button></div>
    <div className="history-filters">
      <label className="history-query">{t('Rechercher un essai')}<input type="search" maxLength={200} placeholder={t('Projet, scénario, identifiant ou date UTC…')} value={filters.query} disabled={!currentContext} onChange={event => updateFilters({ query: event.target.value })} /></label>
      <label>{t('Statut technique')}<select value={filters.status} disabled={!currentContext} onChange={event => updateFilters({ status: event.target.value })}><option value="all">{t('Tous les statuts')}</option>{Object.entries(RUN_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select></label>
      <label>{t('Verdict humain')}<select value={filters.verdict} disabled={!currentContext} onChange={event => updateFilters({ verdict: event.target.value })}><option value="all">{t('Tous les verdicts')}</option>{Object.entries(RUN_VERDICT_LABELS).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select></label>
    </div>
    <div className="history-summary"><p role="status">{loading ? t('Chargement de l’historique…') : page && currentContext ? t('{shown} / {total} essais affichés', { shown: rows.length, total: page.total }) : t('Historique indisponible')}</p><button className="text-link" disabled={!hasFilters || !currentContext} onClick={() => updateFilters({ query: '', status: 'all', verdict: 'all' })}>{t('Effacer les filtres')}</button></div>
    <p className="small-muted history-limit">{t('Tous les projets du dossier actif. Recherche et dates en UTC. Les nouveaux essais apparaissent après Actualiser ; statuts et verdicts restent à jour à chaque page.')}</p>
    {page && <p className="small-muted history-workspace">{t('Dossier : {id}', { id: page.workspace_id })}</p>}
    {error && <p className="inline-error" role="alert">{t(error)}</p>}
    <div className="run-list">{rows.map(run => {
      const id = run.id ?? run.run_id ?? '';
      return <div className="saved-run" key={id} data-run-id={id}><div className="saved-run-details"><strong>{run.project_name ?? id}</strong><small>{run.project_id}</small><small>{date(run)} UTC</small><code className="history-run-id">{id}</code><span className="history-scenario">{run.scenario_name ?? t('Essai manuel')}{run.scenario_id ? ` · ${run.scenario_id}` : ''}</span><dl className="history-outcomes"><div><dt>{t('Statut technique')}</dt><dd>{run.status ? t(RUN_STATUS_LABELS[run.status] ?? run.status) : t('Non renseigné')}</dd></div><div><dt>{t('Verdict humain')}</dt><dd>{run.verdict ? t(RUN_VERDICT_LABELS[run.verdict] ?? run.verdict) : t('Non renseigné')}</dd></div></dl></div><div className="button-row"><button className="button compact-button" onClick={() => exportRun(id, 'csv')}>CSV</button><button className="button compact-button" onClick={() => exportRun(id, 'report')}>{t('Rapport')}</button><button className="button compact-button" onClick={() => exportRun(id, 'json')}>JSON</button></div></div>;
    })}{page && !loading && !error && !rows.length && <div className="empty-inline">{hasFilters ? t('Aucun essai ne correspond aux filtres.') : t('Aucun essai enregistré.')}</div>}</div>
    <div className="history-pagination"><button className="button compact-button" disabled={loading || !currentContext || Boolean(error) || navigation.index === 0} onClick={() => turnPage(navigation.index - 1)}>{t('Page précédente')}</button><span>{t('Page {page}', { page: navigation.index + 1 })}</span><button className="button compact-button" disabled={loading || !currentContext || Boolean(error) || !page?.next_cursor} onClick={() => turnPage(navigation.index + 1)}>{t('Page suivante')}</button><button className="button compact-button" disabled={loading || !currentContext} onClick={refresh}>{t('Actualiser')}</button></div>
  </section></div>;
}
