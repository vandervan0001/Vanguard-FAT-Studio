import { createContext, useContext, useEffect, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { diagnosticProfile, displayValue } from './signal';
import type { PreparedAction, Project, Snapshot, Tag } from './types';

type StimulusDraft = { unit: PreparedAction['unit']; value: string; diagnostic: boolean };
type SavedStimulus = { signature: string; draft: StimulusDraft | null; invalidated: boolean };
type Preferences = {
  selectedTrends: string[];
  setSelectedTrends: Dispatch<SetStateAction<string[]>>;
  stimuli: Record<string, SavedStimulus>;
  setStimuli: Dispatch<SetStateAction<Record<string, SavedStimulus>>>;
};
const PreferenceContext = createContext<Preferences | null>(null);

function stimulusSignature(tag: Tag, runId: string | null): string {
  return JSON.stringify([runId, tag.data_type, tag.direction, tag.writable, tag.node_id,
    tag.plc_address, tag.plc_symbol, tag.unit, tag.min, tag.max, tag.initial_value,
    tag.signal ? Object.entries(tag.signal).sort(([left], [right]) => left.localeCompare(right)) : null]);
}

/** Memory for one loaded project in this tab; never persisted or sent to the service. */
export function ViewPreferences({ project, state, children }: { project: Project; state: Snapshot | null; children: ReactNode }) {
  const [selectedTrends, setSelectedTrends] = useState(() => project.tags.filter(tag => tag.data_type !== 'BOOL').slice(0, 5).map(tag => tag.id));
  const [stimuli, setStimuli] = useState<Record<string, SavedStimulus>>({});
  const contracts = useMemo(() => new Map(project.tags.map(tag => [tag.id, stimulusSignature(tag, state?.run_id ?? null)])), [project.tags, state?.run_id]);
  useEffect(() => {
    setSelectedTrends(current => current.every(id => contracts.has(id)) ? current : current.filter(id => contracts.has(id)));
    setStimuli(current => {
      let changed = false;
      const next: Record<string, SavedStimulus> = {};
      for (const [id, saved] of Object.entries(current)) {
        const signature = contracts.get(id);
        if (signature === undefined) { changed = true; continue; }
        if (signature !== saved.signature) {
          next[id] = { signature, draft: null, invalidated: true };
          changed = true;
        } else next[id] = saved;
      }
      return changed ? next : current;
    });
  }, [contracts]);
  return <PreferenceContext.Provider value={{ selectedTrends, setSelectedTrends, stimuli, setStimuli }}>{children}</PreferenceContext.Provider>;
}

function usePreferences(): Preferences {
  const context = useContext(PreferenceContext);
  if (!context) throw new Error('View preferences require a loaded project.');
  return context;
}

export function useTrendSelection() {
  const { selectedTrends, setSelectedTrends } = usePreferences();
  return [selectedTrends, setSelectedTrends] as const;
}

export function useStimulusDraft(tag: Tag, state: Snapshot) {
  const { stimuli, setStimuli } = usePreferences();
  const signature = stimulusSignature(tag, state.run_id);
  const saved = stimuli[tag.id];
  const compatible = saved?.signature === signature;
  const initialUnit = diagnosticProfile(tag, state.tags[tag.id]) ? 'native' : tag.signal ? 'engineering' : 'native';
  const initial: StimulusDraft = { unit: initialUnit, value: String(displayValue(tag, state.tags[tag.id]?.value ?? tag.initial_value, initialUnit)), diagnostic: false };
  const draft = compatible && saved.draft ? saved.draft : initial;
  const update = (patch: Partial<StimulusDraft>) => setStimuli(current => {
    const existing = current[tag.id];
    const previous = existing?.signature === signature && existing.draft ? existing.draft : initial;
    return { ...current, [tag.id]: { signature, draft: { ...previous, ...patch }, invalidated: false } };
  });
  return { ...draft, update, invalidated: Boolean(saved && (!compatible || saved.invalidated)) };
}

export function matchesLocalSearch(query: string, value: string): boolean {
  const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
  const searched = normalize(value);
  return normalize(query).trim().split(/\s+/).filter(Boolean).every(term => searched.includes(term));
}
