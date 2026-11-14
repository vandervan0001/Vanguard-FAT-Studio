import { t, useLocale } from './i18n';
import { useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { api } from './api';
import { useStimulusDraft } from './ViewPreferences';
import { IoControl, ioBlockReason, READ_ONLY_IO } from './IoAccess';
import { actionPreview, diagnosticLabel, diagnosticProfile, displayValue, engineeringUnit, nativeValue, stimulusUnits } from './signal';
import { fmt, type PreparedAction, type Scalar, type Snapshot, type Tag } from './types';

export function ForceField({ tag, state, onSnapshot, onError, unavailable }: { tag: Tag; state: Snapshot; unavailable?: string; onSnapshot: (state: Snapshot) => void; onError: (message: string) => void }) {
  useLocale();
  const { unit, value, diagnostic, update: updateDraft, invalidated } = useStimulusDraft(tag, state);
  const setValue = (value: string) => updateDraft({ value });
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const current = state.tags[tag.id];
  const reason = tag.writable ? ioBlockReason(state, unavailable, true) : READ_ONLY_IO;
  const inactive = Boolean(reason);
  const parsed: Scalar = tag.data_type === 'BOOL' ? value === 'true' : Number(value);
  const prepared = { action: 'force' as const, target: tag.id, value: parsed, unit, diagnostic };
  let percentage = 0;
  let preparedProfile: ReturnType<typeof diagnosticProfile> = null;
  try {
    if (tag.signal) {
      const raw = nativeValue(tag, parsed, unit, diagnostic);
      preparedProfile = diagnostic ? diagnosticProfile(tag, { value: raw, quality: 'out_of_range' }) : null;
      if (!preparedProfile) percentage = Number(displayValue(tag, raw, 'percent'));
    }
  } catch { /* Invalid typed input stays editable; the server still validates the submitted stimulus. */ }
  const setPercentage = (percentage: number) => {
    if (!tag.signal) return;
    const raw = nativeValue(tag, percentage, 'percent');
    setValue(String(displayValue(tag, raw, unit)));
  };
  const apply = async (release = false, stimulus = prepared) => {
    if (busyRef.current || inactive || !state.run_id) return;
    busyRef.current = true; setBusy(true);
    try {
      if (!release && stimulus === prepared && value.trim() === '') throw new Error('Saisissez une valeur avant de forcer la mesure.');
      if (!release) nativeValue(tag, stimulus.value, stimulus.unit, stimulus.diagnostic);
      onSnapshot(await api<Snapshot>(release ? `/force/${encodeURIComponent(tag.id)}` : tag.data_type === 'BOOL' ? '/force' : '/force/stimulus', release ? 'DELETE' : 'POST', release ? undefined : { tag_id: tag.id, value: stimulus.value, ...(tag.data_type !== 'BOOL' ? { unit: stimulus.unit, diagnostic: stimulus.diagnostic } : {}) }, undefined, state.run_id));
    } catch (error) { onError(error instanceof Error ? error.message : String(error)); } finally { busyRef.current = false; setBusy(false); }
  };
  return <IoControl target={tag.name} reason={reason}><div className="force-control">
    {invalidated && <small className="stimulus-draft-notice" aria-live="polite">{t('Stimulus préparé réinitialisé : l’essai ou la définition de la variable a changé.')}</small>}
    {tag.signal && <select className="force-unit" aria-label={t("Unité de stimulus {p0}", { p0: tag.name })} disabled={inactive || busy} value={unit} onChange={event => { const next = event.target.value as PreparedAction['unit']; let raw = current?.value ?? tag.initial_value; try { raw = nativeValue(tag, parsed, unit, diagnostic); } catch { /* Start the new unit from the acquired value if the draft is invalid. */ } updateDraft({ unit: next, value: String(displayValue(tag, raw, next)) }); }}>{stimulusUnits(tag).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select>}
    <div className={`force-field ${current?.forced ? 'active' : ''}`}>
      {tag.data_type === 'BOOL' ? <select disabled={inactive || busy} aria-label={t("Forçage {p0}", { p0: tag.name })} value={value} onChange={event => setValue(event.target.value)}><option value="false">FALSE</option><option value="true">TRUE</option></select>
        : <input disabled={inactive || busy} type="number" step={unit !== 'native' || tag.data_type === 'REAL' ? 'any' : '1'} min={diagnostic ? undefined : unit === 'mA' ? 4 : unit === 'V' || unit === 'percent' ? 0 : unit === 'engineering' ? tag.signal?.engineering_min ?? 0 : tag.min ?? undefined} max={diagnostic ? undefined : unit === 'mA' ? 20 : unit === 'V' ? 10 : unit === 'percent' ? 100 : unit === 'engineering' ? tag.signal?.engineering_max ?? 100 : tag.max ?? undefined} aria-label={t("Forçage {p0}", { p0: tag.name })} value={value} onChange={event => setValue(event.target.value)} />}
      <button disabled={inactive || busy || !tag.writable} onClick={() => void apply()} title={t("Forcer {p0}", { p0: tag.name })}>{current?.forced ? t("Modifier") : t("Forcer")}</button>
      {current?.forced && <button disabled={inactive || busy} onClick={() => void apply(true)} title={t("Libérer {p0}", { p0: tag.name })} aria-label={t("Libérer {p0}", { p0: tag.name })}><RotateCcw size={13} /></button>}
    </div>
    {tag.signal && <><small className="conversion-preview">{value === '' ? t("Saisissez le stimulus") : actionPreview(tag, prepared)}</small><div className="stimulus-slider"><label htmlFor={`stimulus-range-${tag.id}`}>{t("Plage nominale")}<span>{preparedProfile ? t("{p0} · hors plage", { p0: diagnosticLabel(preparedProfile) }) : `${fmt(percentage, 1)} %`}</span></label><input id={`stimulus-range-${tag.id}`} aria-label={t("Pourcentage {p0}", { p0: tag.name })} disabled={inactive || busy} type="range" min={0} max={100} step={.1} value={Math.max(0, Math.min(100, percentage))} onChange={event => setPercentage(Number(event.target.value))} /><div className="stimulus-presets">{[0, 25, 50, 100].map(percent => <button key={percent} disabled={inactive || busy} onClick={() => setPercentage(percent)} aria-label={t("Préparer {p0} % {p1}", { p0: percent, p1: tag.name })}>{percent} %</button>)}</div><small>{fmt(tag.signal.engineering_min ?? 0)} {t("à")} {fmt(tag.signal.engineering_max ?? 100)} {engineeringUnit(tag)} ↔ {fmt(tag.signal.raw_min)} {t("à")} {fmt(tag.signal.raw_max)} {tag.unit || t("brut")}</small></div></>}
    {tag.data_type !== 'BOOL' && <div className="stimulus-diagnostic"><label className="check-label"><input aria-label={t("Diagnostic hors plage {p0}", { p0: tag.name })} type="checkbox" disabled={inactive || busy} checked={diagnostic} onChange={event => updateDraft({ diagnostic: event.target.checked })} />{t("Stimulus de diagnostic hors plage")}</label>{tag.signal?.kind === '4-20mA' && diagnostic && <><div className="button-row">{[0, 24].map(value => <button className="button compact-button" key={value} disabled={inactive || busy || !tag.writable} onClick={() => { updateDraft({ unit: 'mA', value: String(value) }); void apply(false, { ...prepared, value, unit: 'mA', diagnostic: true }); }}>{t("Injecter")} {value} mA</button>)}</div><small>{t("Codes du profil : bas")} {fmt(tag.signal.underflow_raw)}{t(", haut")} {fmt(tag.signal.overflow_raw)}{t(". À qualifier pour le module testé.")}</small></>}</div>}
  </div></IoControl>;
}
