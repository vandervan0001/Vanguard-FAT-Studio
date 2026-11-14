import { useSyncExternalStore } from 'react';
import shell from './locales/shell.json' with { type: 'json' };
import pid from './locales/pid.json' with { type: 'json' };
import controls from './locales/controls.json' with { type: 'json' };
import service from './locales/service.json' with { type: 'json' };

export type Locale = 'fr' | 'en';
const storageKey = 'fat-studio.locale';
const messages: Record<string, string> = { ...service, ...shell, ...pid, ...controls };
const listeners = new Set<() => void>();

function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === 'fr' || saved === 'en') return saved;
  } catch { /* A blocked browser store must not prevent using the workbench. */ }
  return typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('en') ? 'en' : 'fr';
}

let locale = initialLocale();
function updateDocument() {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = locale;
  document.title = locale === 'en' ? 'Vanguard FAT Studio · Local simulation workbench' : 'Vanguard FAT Studio — Banc de simulation local';
  document.querySelector('meta[name="description"]')?.setAttribute('content', locale === 'en'
    ? 'Local FAT workbench: P&ID, process simulation and PLC tests.'
    : 'Banc FAT local : P&ID, simulation de procédé et essais PLC.');
}
updateDocument();

export const getLocale = (): Locale => locale;
export function setLocale(next: Locale): void {
  if (next !== 'fr' && next !== 'en') return;
  if (next === locale) return;
  locale = next;
  try { localStorage.setItem(storageKey, next); } catch { /* Keep the in-memory choice. */ }
  updateDocument();
  listeners.forEach(listener => listener());
}

if (typeof window !== 'undefined') window.addEventListener('storage', event => {
  if (event.key !== storageKey || (event.newValue !== 'fr' && event.newValue !== 'en') || event.newValue === locale) return;
  locale = event.newValue;
  updateDocument();
  listeners.forEach(listener => listener());
});

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export function useLocale() {
  return { locale: useSyncExternalStore(subscribe, getLocale, () => 'fr' as Locale), setLocale };
}

// Only explicitly marked application text is translated. Projects, evidence and
// API payloads retain their original values in memory and on disk.
const templateMessages = Object.entries(messages).filter(([source]) => /\{[\w.]+\}/.test(source)).map(([source, target]) => {
  const names: string[] = [];
  const pattern = source.split(/(\{[\w.]+\})/g).map(part => {
    if (/^\{[\w.]+\}$/.test(part)) { names.push(part.slice(1, -1)); return '([\\s\\S]*?)'; }
    return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }).join('');
  return { source, pattern: new RegExp(`^${pattern}$`), names, target, specificity: source.replace(/\{[\w.]+\}/g, '').length };
}).sort((left, right) => right.specificity - left.specificity);

// These wrappers contain another application diagnostic, rather than user text.
const diagnosticArguments: Record<string, string> = {
  'Projet invalide : {0}': '0',
  'Mapping OPC UA invalide avant écriture :\n{0}': '0',
  'CSV ligne {0} : {1}': '1',
  'Étape {p0} : {p1}': 'p1',
};

export function t(source: string, values?: Record<string, string | number>): string {
  let result = locale === 'en' && Object.hasOwn(messages, source) ? messages[source] : source;
  let replacements = values;
  if (locale === 'en' && !values && !Object.hasOwn(messages, source)) {
    const validation = /^(.*?Value error, )([\s\S]+)$/.exec(source);
    if (validation) return validation[1] + t(validation[2]);
    for (const template of templateMessages) {
      const match = template.pattern.exec(source);
      if (!match) continue;
      result = template.target;
      replacements = Object.fromEntries(template.names.map((name, index) => [name, match[index + 1]]));
      const nested = diagnosticArguments[template.source];
      if (nested && replacements[nested]) replacements[nested] = t(String(replacements[nested]));
      break;
    }
    if (!replacements && source.includes('\n')) return source.split('\n').map(line => t(line)).join('\n');
  }
  return replacements ? result.replace(/\{([\w.]+)\}/g, (whole, name: string) => Object.hasOwn(replacements!, name) ? String(replacements![name]) : whole) : result;
}
