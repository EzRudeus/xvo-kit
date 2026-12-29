import regional from './regional.json';
import { useCallback, useSyncExternalStore } from 'react';
import enDict from './locales/en.json';
import spreadsheetPdf from './spreadsheet-pdf.json';
import type { LocaleCode } from '../types/tool';
import { setSavedLocale, usePreferences } from '../state/preferences';
import { isRtlLocaleCode, isValidLocale } from '../utils/router';

export interface LocaleInfo {
  code: LocaleCode;
  nativeName: string;
  englishName: string;
  dir: 'ltr' | 'rtl';
}

export const SUPPORTED_LOCALES: readonly LocaleInfo[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', dir: 'ltr' },
  { code: 'zh', nativeName: '简体中文', englishName: 'Chinese', dir: 'ltr' },
  { code: 'ja', nativeName: '日本語', englishName: 'Japanese', dir: 'ltr' },
  { code: 'es', nativeName: 'Español', englishName: 'Spanish', dir: 'ltr' },
  { code: 'fr', nativeName: 'Français', englishName: 'French', dir: 'ltr' },
  { code: 'de', nativeName: 'Deutsch', englishName: 'German', dir: 'ltr' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', dir: 'ltr' },
  { code: 'pt', nativeName: 'Português', englishName: 'Portuguese', dir: 'ltr' },
  { code: 'ru', nativeName: 'Русский', englishName: 'Russian', dir: 'ltr' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu', dir: 'ltr' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', dir: 'ltr' },
  { code: 'pl', nativeName: 'Polski', englishName: 'Polish', dir: 'ltr' },
  { code: 'nl', nativeName: 'Nederlands', englishName: 'Dutch', dir: 'ltr' },
  { code: 'kn', nativeName: 'ಕನ್ನಡ', englishName: 'Kannada', dir: 'ltr' },
  { code: 'vi', nativeName: 'Tiếng Việt', englishName: 'Vietnamese', dir: 'ltr' },
  { code: 'id', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian', dir: 'ltr' },
  { code: 'ur', nativeName: 'اردو', englishName: 'Urdu', dir: 'rtl' },
  { code: 'bho', nativeName: 'भोजपुरी', englishName: 'Bhojpuri', dir: 'ltr' },
  { code: 'mai', nativeName: 'मैथिली', englishName: 'Maithili', dir: 'ltr' },
  { code: 'ko', nativeName: '한국어', englishName: 'Korean', dir: 'ltr' },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', dir: 'ltr' },
  { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', dir: 'rtl' },
  { code: 'it', nativeName: 'Italiano', englishName: 'Italian', dir: 'ltr' },
  { code: 'tr', nativeName: 'Türkçe', englishName: 'Turkish', dir: 'ltr' },
  { code: 'uk', nativeName: 'Українська', englishName: 'Ukrainian', dir: 'ltr' },
  { code: 'th', nativeName: 'ไทย', englishName: 'Thai', dir: 'ltr' },
  { code: 'sv', nativeName: 'Svenska', englishName: 'Swedish', dir: 'ltr' },
  { code: 'cs', nativeName: 'Čeština', englishName: 'Czech', dir: 'ltr' },
  { code: 'el', nativeName: 'Ελληνικά', englishName: 'Greek', dir: 'ltr' },
  { code: 'ro', nativeName: 'Română', englishName: 'Romanian', dir: 'ltr' },
] as const;

export type LocaleDict = typeof enDict & {
  tools: Record<string, { name: string; shortDesc?: string }>;
};

const subscribers = new Set<() => void>();
function subscribe(fn: () => void) {
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
}
const loadedLocales = new Map<LocaleCode, Partial<LocaleDict>>([['en', enDict as LocaleDict]]);

// Auto-discover per-batch English tool metadata (./tools/*.json) without edit conflicts
const discoveredToolLocaleModules = import.meta.glob<{
  default: Record<string, { name: string; shortDesc: string }>;
}>('./tools/*.json', { eager: true });

const mergedEnglishTools: Record<string, { name: string; shortDesc?: string }> = {
  ...((enDict as LocaleDict).tools || {}),
};

for (const mod of Object.values(discoveredToolLocaleModules)) {
  if (mod?.default && typeof mod.default === 'object') {
    Object.assign(mergedEnglishTools, mod.default);
  }
}

// Optional dynamic loader hook for M11.1 locale JSON files without breaking when absent
const localeImporters = import.meta.glob(['./locales/*.json', '!./locales/en.json'], {
  eager: false,
}) as Record<string, () => Promise<{ default: Partial<LocaleDict> }>>;

export async function loadLocaleBundle(locale: LocaleCode): Promise<void> {
  if (loadedLocales.has(locale)) return;
  if (Object.hasOwn(regional,locale)) {
    loadedLocales.set(locale,regional[locale as keyof typeof regional] as Partial<LocaleDict>);
    subscribers.forEach(fn=>fn());
    return;
  }
  const importer = localeImporters[`./locales/${locale}.json`];
  if (!importer) return;
  try {
    const mod = await importer();
    if (mod?.default) {
      loadedLocales.set(locale, mod.default);
      subscribers.forEach((fn) => fn());
    }
  } catch {
    // Fallback gracefully to English
  }
}

export function getLocale(): LocaleCode {
  if (typeof document !== 'undefined' && isValidLocale(document.documentElement.lang)) {
    return document.documentElement.lang;
  }
  return 'en';
}

export async function setLocale(locale: LocaleCode): Promise<void> {
  await loadLocaleBundle(locale);
  setSavedLocale(locale);
}

export function isRtlLocale(locale?: LocaleCode): boolean {
  return isRtlLocaleCode(locale ?? getLocale());
}

export function titleCaseSlug(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((word) => {
      if (
        /^(pdf|csv|tsv|json|yaml|xml|html|css|js|sql|svg|png|jpg|webp|avif|gif|ico|bmp|url|jwt|ip|ipv6|cidr|utm|http|api|totp|rsa|ssh|qr|ean|upc|dpi|bmi|roi|roas|cpc|cpm|ctr|emi|cagr|sip|vat|exif|mp3|wav)$/i.test(
          word,
        )
      ) {
        return word.toUpperCase();
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

function getNested(obj: unknown, keyPath: string): unknown {
  if (!obj || typeof obj !== 'object') return undefined;
  const parts = keyPath.split('.');
  let curr: unknown = obj;
  for (const part of parts) {
    if (!curr || typeof curr !== 'object' || !(part in curr)) return undefined;
    curr = (curr as Record<string, unknown>)[part];
  }
  return curr;
}

export function translate(
  locale: LocaleCode,
  key: string,
  vars?: Record<string, string | number>,
): string {
  const activeDict = loadedLocales.get(locale);
  const raw = getNested(activeDict, key) ?? getNested(enDict, key) ?? key;

  if (typeof raw !== 'string') return key;
  const branded = (/(?:^|\.)(homeTitle|statToolsValue|tagline)$/.test(key) ? raw.replaceAll('549', '565') : raw).replaceAll('XVO Kit','XVOKIT').replaceAll('ToolBox', 'XVOKIT').replaceAll('548+', '565');
  if (!vars) return branded;

  return branded.replace(/\{(\w+)\}/g, (_, k: string) =>
    vars[k] !== undefined ? String(vars[k]) : `{${k}}`,
  );
}

export function getToolMeta(
  slug: string,
  locale: LocaleCode = getLocale(),
): { name: string; shortDesc: string } {
  if (slug === 'xlsx-to-pdf') return spreadsheetPdf[locale] ?? spreadsheetPdf.en;
  const activeDict = loadedLocales.get(locale) as LocaleDict | undefined;
  const localizedEntry = locale === 'en' ? undefined : activeDict?.tools?.[slug];
  const fallbackEntry = mergedEnglishTools[slug];
  const name = localizedEntry?.name || fallbackEntry?.name || titleCaseSlug(slug);
  const shortDesc =
    localizedEntry?.shortDesc ||
    fallbackEntry?.shortDesc ||
    `Run ${name} locally in your browser with zero uploads.`;
  return { name, shortDesc };
}

export function useT() {
  const { locale } = usePreferences();

  const ready = useSyncExternalStore(
    subscribe,
    () => loadedLocales.has(locale),
    () => locale === 'en',
  );
  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => translate(locale, key, vars),
    [locale, ready],
  );

  const toolMeta = useCallback((slug: string) => getToolMeta(slug, locale), [locale, ready]);

  return {
    t,
    locale,
    isRtl: isRtlLocaleCode(locale),
    toolMeta,
    setLocale,
  };
}
