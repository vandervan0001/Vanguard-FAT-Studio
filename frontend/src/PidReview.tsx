import { useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, FileSearch, FlaskConical, ShieldCheck, Upload, X } from 'lucide-react';
import { api, downloadText } from './api';
import type { Project } from './types';
import { useModalKeyboard } from './useModalKeyboard';
import './pid-review.css';

const MAX_FILE = 2 * 1024 * 1024;
const PAGE_SIZE = 40;
const EXAMPLE = JSON.stringify({
  schema_version: '1.0', plant: { id: 'training', name: 'Exemple · Remplissage de cuve' },
  nodes: [
    { id: 'P-101', type: 'Equipment', label: 'Pompe de remplissage', tag: 'P-101', sheets: ['01'] },
    { id: 'TK-101', type: 'Equipment', label: 'Cuve', tag: 'TK-101', sheets: ['01'] },
    { id: 'LT-101', type: 'Instrument', label: 'Niveau de cuve', tag: 'LT-101', sheets: ['01'] },
  ],
  edges: [
    { id: 'L-01', type: 'FLOWS_TO', source: 'P-101', target: 'TK-101', sheet: '01', attributes: { flow_direction: 'inferred' } },
    { id: 'M-01', type: 'MEASURES', source: 'LT-101', target: 'TK-101', sheet: '01' },
  ],
  issues: [{ severity: 'warning', message: 'Sens de la conduite L-01 à confirmer sur le plan.' }],
}, null, 2);

const MATCH = { not_found: 'Sans correspondance', ambiguous: 'Ambigu', candidate: 'Candidat à vérifier' } as const;
type Match = keyof typeof MATCH;
type Entry = { tag: string; category: 'equipment' | 'instrument'; ref: string; match: Match; fat_candidates: string[]; sheets?: unknown; provenance?: unknown };
type Review = {
  source: { name: string; sha256: string; format: string };
  entries: Entry[];
  comparison: { counts: Partial<Record<Match, number>>; sha256: string; fat_not_matched: Array<{ category: Entry['category']; id: string }> };
  review: Record<string, unknown>;
};
const CATEGORY = { equipment: 'Équipement', instrument: 'Instrument' };
const SIGNAL_LISTS = {
  inferred_flow: 'Sens de circulation déduits',
  equipment_flow: 'Liaisons entre équipements',
  control_links: 'Mesures, commandes et signaux',
  loops: 'Boucles',
  interlocks: 'Interverrouillages',
  upstream_issues: 'Points signalés à la lecture du plan',
  holds: 'Réserves de conception',
  lines: 'Conduites',
};

function concise(item: unknown): string {
  if (typeof item === 'string') return item;
  if (!item || typeof item !== 'object') return JSON.stringify(item);
  const fields = item as Record<string, unknown>;
  const route = fields.from && fields.to ? [fields.from, '→', fields.to] : [];
  return [fields.ref ?? fields.seq ?? fields.id, fields.message ?? fields.type ?? fields.kind, ...route]
    .filter(value => typeof value === 'string' || typeof value === 'number').join(' · ') || JSON.stringify(item);
}

function sheets(entry: Entry): string {
  const named: unknown[] = Array.isArray(entry.sheets) ? entry.sheets : [];
  const pages: unknown[] = Array.isArray(entry.provenance) ? entry.provenance : [];
  return [...new Set([
    ...named.filter((value): value is string => typeof value === 'string'),
    ...pages.flatMap(value => value && typeof value === 'object' && 'page' in value && typeof value.page === 'number'
      ? [`p. ${value.page}`] : []),
  ])].join(', ');
}

function reviewCsv(entries: Entry[]): string {
  // Text-only spreadsheet cells even when a repère starts with a formula marker.
  const cell = (value: string) => '"' + (/^[\s\u0000-\u001f]*[=+@-]/.test(value) ? "'" : '') + value.replaceAll('"', '""') + '"';
  const lines = [['Repère', 'Type', 'Feuille / page', 'Référence', 'Rapprochement', 'Candidats FAT'],
    ...entries.map(item => [item.tag, CATEGORY[item.category], sheets(item), item.ref,
      MATCH[item.match], item.fat_candidates.join(', ')])];
  return '\uFEFF' + lines.map(line => line.map(cell).join(';')).join('\r\n') + '\r\n';
}

export function PidReview({ project, dirty, onClose }: { project: Project; dirty: boolean; onClose: () => void }) {
  const [source, setSource] = useState('');
  const [review, setReview] = useState<Review | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<Match | 'all'>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const pending = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useModalKeyboard(true, onClose);
  useEffect(() => () => pending.current?.abort(), []);

  async function run(name: string, read: () => string | Promise<string>) {
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    setLoading(true); setError(''); setReview(null); setSource(name); setPage(0); setFilter('all'); setQuery('');
    try {
      const text = await read();
      if (request.signal.aborted) return;
      setReview(await api<Review>('/pid/review', 'POST', { source: text, project }, request.signal));
    } catch (cause) {
      if (!request.signal.aborted) setError(cause instanceof Error ? cause.message : 'Impossible de lire ce fichier.');
    } finally {
      if (!request.signal.aborted) setLoading(false);
    }
  }

  const shown = (review?.entries ?? []).filter(item => (filter === 'all' || item.match === filter)
    && [item.tag, item.ref, ...item.fat_candidates].some(value => value.toLowerCase().includes(query.trim().toLowerCase())));
  const pages = Math.ceil(shown.length / PAGE_SIZE);
  const current = shown.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return <div className="modal-backdrop"><section className="modal pid-review" role="dialog" aria-modal="true" aria-labelledby="pid-review-title">
    <header className="modal-heading">
      <div><span className="eyebrow">Avant l’essai</span><h2 id="pid-review-title">Relire un P&ID</h2></div>
      <button type="button" className="icon-button" aria-label="Fermer la revue P&ID" onClick={onClose}><X size={20} /></button>
    </header>
    <p className="pid-intro">Repérez les écarts entre le dessin et <strong>{project.name}</strong>{dirty ? ' (brouillon non enregistré)' : ''}, avant de configurer les entrées et les sorties.</p>
    <div className="pid-source-box">
      <div><FileSearch size={19} /><div><strong>Choisir un export du dessin</strong><p><code>graph.json</code> de PID-to-Knowledge-Graph ou <code>model.json</code> de AI-PID-Generator. Pour un PDF, générez d’abord le graphe.</p></div></div>
      <input ref={input} type="file" accept=".json,application/json" aria-label="Fichier JSON du P&ID" hidden onChange={event => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) void run(file.name, async () => {
          if (file.size > MAX_FILE) throw new Error('Le fichier dépasse 2 Mio. Utilisez la commande pid-review pour les grands graphes.');
          return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await file.arrayBuffer());
        });
      }} />
      <div className="button-row">
        <button type="button" className="button primary" onClick={() => input.current?.click()}><Upload size={16} />Choisir un JSON</button>
        <button type="button" className="button" onClick={() => void run('exemple-remplissage.json', () => EXAMPLE)}><FlaskConical size={16} />Voir un exemple</button>
        <button type="button" className="text-link" onClick={() => downloadText(EXAMPLE, 'exemple-remplissage.json')}>Télécharger l’exemple</button>
      </div>
      <div className="pid-local"><ShieldCheck size={15} /> Lecture sur ce poste. Le projet et l’automate ne sont pas modifiés.</div>
    </div>
    <div role="status" aria-live="polite">
      {loading && <p>Lecture de {source}…</p>}
      {review && <p className="pid-report-caption"><strong>{review.source.name}</strong> · {source} · {review.entries.length} repère(s) · <span>Revue humaine à faire</span></p>}
    </div>
    {error && <p className="pid-error" role="alert">{error}</p>}
    {review && <>
      <div className="pid-grade">
        {Object.entries(MATCH).map(([key, label]) => <button type="button" key={key} aria-pressed={filter === key} className="pid-count" onClick={() => {
          setFilter(current => current === key ? 'all' : key as Match); setPage(0);
        }}><strong>{review.comparison.counts[key as Match] ?? 0}</strong><span>{label}</span></button>)}
      </div>
      <div className="pid-filter">
        <label>Rechercher un repère<input type="search" placeholder="Ex. LT-101" value={query} onChange={event => { setQuery(event.target.value); setPage(0); }} /></label>
        <button type="button" className="text-link" disabled={filter === 'all' && !query} onClick={() => { setFilter('all'); setQuery(''); setPage(0); }}>Tout afficher</button>
      </div>
      {current.length ? <div className="pid-table-wrap" tabIndex={0} aria-label="Tableau des repères"><table className="pid-table"><thead><tr><th>Repère du plan</th><th>Feuille / référence</th><th>Dans le projet FAT</th></tr></thead>
        <tbody>{current.map((item, index) => <tr key={`${item.ref}-${index}`}><td><strong>{item.tag}</strong><small>{CATEGORY[item.category]}</small></td><td>{sheets(item)}<small>{item.ref}</small></td><td><strong>{MATCH[item.match]}</strong>{item.fat_candidates.length > 0 && <small>{item.fat_candidates.join(', ')}</small>}</td></tr>)}</tbody></table></div>
        : <p>Aucun repère à afficher avec ce filtre.</p>}
      {pages > 1 && <div className="pid-pagination"><button className="button" disabled={page === 0} onClick={() => setPage(value => value - 1)}>Précédent</button><span>Page {page + 1} sur {pages}</span><button className="button" disabled={page + 1 >= pages} onClick={() => setPage(value => value + 1)}>Suivant</button></div>}
      <div className="pid-findings">
        {Object.entries(SIGNAL_LISTS).map(([key, label]) => {
          const rows = review.review[key];
          return Array.isArray(rows) && rows.length > 0 ? <details key={key}><summary>{label} ({rows.length})</summary>
            <ul>{rows.slice(0, 12).map((value, index) => <li key={index}>{concise(value)}</li>)}</ul>
            {rows.length > 12 && <p>Liste complète dans le rapport JSON.</p>}</details> : null;
        })}
        {!!review.comparison.fat_not_matched.length && <details><summary>Éléments FAT sans correspondance unique ({review.comparison.fat_not_matched.length})</summary><ul>
          {review.comparison.fat_not_matched.slice(0, 12).map(item => <li key={`${item.category}-${item.id}`}>{CATEGORY[item.category]} · {item.id}</li>)}</ul>
          {review.comparison.fat_not_matched.length > 12 && <p>Liste complète dans le rapport JSON.</p>}</details>}
      </div>
      <footer className="pid-review-footer"><p>Vérifiez les repères et réserves sur le plan, puis renseignez les variables et les conditions d’essai dans le banc.</p>
        <div className="button-row">
        <button type="button" className="button" disabled={!shown.length} onClick={() => downloadText(reviewCsv(shown), 'reperes-pid.csv', 'text/csv;charset=utf-8')}><ArrowDownToLine size={15} />Exporter les repères filtrés</button>
        <button type="button" className="button" onClick={() => downloadText(JSON.stringify(review, null, 2), 'revue-pid.fat.json')}><ArrowDownToLine size={15} />Télécharger le rapport JSON</button>
      </div></footer>
    </>}
  </section></div>;
}
