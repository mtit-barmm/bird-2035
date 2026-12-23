import { useSyncExternalStore } from 'react';
import fil from '@/locales/fil.json';

/**
 * Language of the menus, sign-in, Settings and notifications. The English text is the key, so a
 * text without a translation shows in English. {name} stands for a part that changes.
 *
 * To add a language: put its file in src/locales, then add it to LANGUAGES and TEXTS.
 */
export const LANGUAGES = [
  { id: 'en', name: 'English' },
  { id: 'fil', name: 'Filipino' },
] as const;
export type Language = (typeof LANGUAGES)[number]['id'];

const TEXTS: Record<Language, Record<string, string>> = { en: {}, fil };
const STORAGE_KEY = 'bird-language';

const isLanguage = (v: unknown): v is Language => LANGUAGES.some((l) => l.id === v);
const read = (): Language => {
  try { const v = localStorage.getItem(STORAGE_KEY); return isLanguage(v) ? v : 'en'; } catch { return 'en'; }
};

let current = read();
const listeners = new Set<() => void>();
const show = (next: Language) => {
  if (next === current) return;
  current = next;
  listeners.forEach((l) => l());
};
window.addEventListener('storage', (e) => { if (e.key === STORAGE_KEY) show(read()); });

export const setLanguage = (next: Language) => {
  try { localStorage.setItem(STORAGE_KEY, next); } catch { /* the choice lasts until the page closes */ }
  show(next);
};

// Texts made on the server, such as "Ana commented", arrive finished. They are matched to the
// entries that hold a {name}. The most specific entry is tried first.
type Pattern = { match: RegExp; names: string[]; to: string };
const patterns = new Map<Language, Pattern[]>();
const patternsOf = (lang: Language): Pattern[] => {
  let list = patterns.get(lang);
  if (!list) {
    list = Object.entries(TEXTS[lang])
      .filter(([from]) => /\{\w+\}/.test(from))
      .sort((a, b) => b[0].replace(/\{\w+\}/g, '').length - a[0].replace(/\{\w+\}/g, '').length)
      .map(([from, to]) => ({
        names: [...from.matchAll(/\{(\w+)\}/g)].map((m) => m[1]),
        match: new RegExp(`^${from.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\w+\}/g, '([^]+?)')}$`),
        to,
      }));
    patterns.set(lang, list);
  }
  return list;
};

type Vars = Record<string, string | number>;
const fill = (text: string, vars?: Vars) => (vars ? text.replace(/\{(\w+)\}/g, (all, name) => String(vars[name] ?? all)) : text);

/** Outside a component. In a component use useTr(), which draws it again when the language changes. */
export function tr(text: string, vars?: Vars): string {
  const texts = TEXTS[current];
  if (text in texts) return fill(texts[text], vars);
  if (!vars && current !== 'en') {
    for (const p of patternsOf(current)) {
      const m = p.match.exec(text);
      if (m) return fill(p.to, Object.fromEntries(p.names.map((n, i) => [n, m[i + 1]])));
    }
  }
  return fill(text, vars);
}

export const useLanguage = (): Language =>
  useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => current);

export function useTr(): typeof tr {
  useLanguage();
  return tr;
}
