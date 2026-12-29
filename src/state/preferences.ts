import {notify} from './notify';
import {regionalLocale} from '../i18n/region';
import { useSyncExternalStore } from 'react';
import type { LocaleCode, ThemeMode } from '../types/tool';
import { isRtlLocaleCode, isValidLocale, parseRoutePath } from '../utils/router';

export const STORAGE_KEYS = {
  theme: 'jk_theme',
  locale: 'jk_locale',
  sidebarCollapsed: 'jk_sidebar_collapsed',
  favorites: 'jk_favorites',
  recents: 'jk_recents',
  supportDismissed: 'jk_support_dismissed'
} as const;

export const LOCAL_DB_NAME = 'xvokit-local-db';
// Existing installations keep their projects and recent files in the original database.
const LEGACY_DB_NAME = 'jellykit-local-db';
async function localDatabaseName() {
  try {
    const databases = await indexedDB.databases();
    if (databases.some(db => db.name === LOCAL_DB_NAME)) return LOCAL_DB_NAME;
    if (databases.some(db => db.name === LEGACY_DB_NAME)) return LEGACY_DB_NAME;
    return LOCAL_DB_NAME;
  } catch {
    // Older browsers cannot enumerate databases.
    return LEGACY_DB_NAME;
  }
}
export const LOCAL_DB_VERSION = 1;
export const LOCAL_DB_STORES = ['recentFiles', 'latexProjects', 'texCache'] as const;

export interface PreferencesSnapshot {
  theme: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  locale: LocaleCode;
  sidebarCollapsed: boolean;
  supportDismissed: boolean;
}

const listeners = new Set<() => void>();

function safeStorageGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): boolean {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);return true;
    }
  } catch {
    // Ignore storage quota or private-mode failures
  }
  return false;
}

function safeStorageRemove(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore
  }
}

export function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'dark') return 'dark';
  if (mode === 'light') return 'light';
  return getSystemPrefersDark() ? 'dark' : 'light';
}

export function getTheme(): ThemeMode {
  const saved = safeStorageGet(STORAGE_KEYS.theme);
  if (saved === 'light' || saved === 'dark' || saved === 'system') {
    return saved;
  }
  return 'dark';
}

export function getSavedLocale(): LocaleCode {
  const saved = safeStorageGet(STORAGE_KEYS.locale);
  if (isValidLocale(saved)) {
    return saved;
  }
  if (typeof document !== 'undefined') {
    const htmlLang = document.documentElement.lang;
    if (isValidLocale(htmlLang)) return htmlLang;
  }
  return 'en';
}

export function getSidebarCollapsed(): boolean {
  return safeStorageGet(STORAGE_KEYS.sidebarCollapsed) === '1';
}

export function isSupportDismissed(): boolean {
  return safeStorageGet(STORAGE_KEYS.supportDismissed) === '1';
}

function buildSnapshot(): PreferencesSnapshot {
  const theme = getTheme();
  return {
    theme,
    resolvedTheme: resolveTheme(theme),
    locale: getSavedLocale(),
    sidebarCollapsed: getSidebarCollapsed(),
    supportDismissed: isSupportDismissed()
  };
}

let cachedSnapshot: PreferencesSnapshot = buildSnapshot();

function notifyListeners(): void {
  cachedSnapshot = buildSnapshot();
  for (const listener of listeners) {
    listener();
  }
}

export function applyThemeToDom(mode: ThemeMode): 'light' | 'dark' {
  const resolved = resolveTheme(mode);
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = resolved;
  }
  return resolved;
}

export function applyLocaleToDom(locale: LocaleCode): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale;
    document.documentElement.dir = isRtlLocaleCode(locale) ? 'rtl' : 'ltr';
  }
}

export function setTheme(mode: ThemeMode): void {
  const saved=safeStorageSet(STORAGE_KEYS.theme,mode);
  notify(saved?mode[0].toUpperCase()+mode.slice(1)+' theme selected.':'Theme could not be saved.',!saved);
  applyThemeToDom(mode);
  notifyListeners();
}

export function toggleLightDarkTheme(): ThemeMode {
  const currentResolved = resolveTheme(getTheme());
  const next: ThemeMode = currentResolved === 'dark' ? 'light' : 'dark';
  setTheme(next);
  return next;
}

export function setSavedLocale(locale: LocaleCode): void {
  const saved=safeStorageSet(STORAGE_KEYS.locale,locale);
  notify(saved?'Language changed · '+locale.toUpperCase():'Language could not be saved.',!saved);
  applyLocaleToDom(locale);
  notifyListeners();
}

export function setSidebarCollapsed(collapsed: boolean): void {
  safeStorageSet(STORAGE_KEYS.sidebarCollapsed, collapsed ? '1' : '0');
  notifyListeners();
}

export function dismissSupportDialog(): void {
  safeStorageSet(STORAGE_KEYS.supportDismissed, '1');
  notifyListeners();
}

export function resetSupportDismissed(): void {
  safeStorageRemove(STORAGE_KEYS.supportDismissed);
  notifyListeners();
}

let mediaBound = false;

export function bootPreferences(): PreferencesSnapshot {
  if(typeof document!=='undefined') document.documentElement.dataset.density=safeStorageGet('jk_density')==='compact'?'compact':'normal';
  const theme = getTheme();
  applyThemeToDom(theme);

  let initialLocale = getSavedLocale();
  if(!isValidLocale(safeStorageGet(STORAGE_KEYS.locale)) && typeof navigator!=='undefined'){
    initialLocale=regionalLocale(Intl.DateTimeFormat().resolvedOptions().timeZone||'',navigator.language||'en');
  }
  if (typeof window !== 'undefined') {
    const raw =
      window.location.hash && window.location.hash.startsWith('#/')
        ? window.location.hash.slice(1)
        : window.location.pathname;
    const parsed = parseRoutePath(raw, initialLocale);
    if (parsed.locale !== initialLocale) {
      initialLocale = parsed.locale;
      safeStorageSet(STORAGE_KEYS.locale, initialLocale);
    }
  }
  applyLocaleToDom(initialLocale);

  if (!mediaBound && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    mediaBound = true;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener?.('change', () => {
      if (getTheme() === 'system') {
        applyThemeToDom('system');
        notifyListeners();
      }
    });
  }

  cachedSnapshot = buildSnapshot();
  return cachedSnapshot;
}

export function subscribePreferences(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getPreferencesSnapshot(): PreferencesSnapshot {
  return cachedSnapshot;
}

export function usePreferences(): PreferencesSnapshot {
  return useSyncExternalStore(subscribePreferences, getPreferencesSnapshot, getPreferencesSnapshot);
}

export async function openLocalDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return null;
  }
  const name = await localDatabaseName();
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, LOCAL_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const store of LOCAL_DB_STORES) {
        if (!db.objectStoreNames.contains(store)) {
          db.createObjectStore(store, { keyPath: 'id' });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function clearAllLocalData(): Promise<void> {
  if(typeof document!=='undefined') document.documentElement.dataset.density='normal';
  try {
    if (typeof localStorage !== 'undefined') {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('jk_')) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        localStorage.removeItem(key);
      }
    }
  } catch {
    // Ignore storage failures
  }

  if (typeof indexedDB !== 'undefined') {
    for (const name of [LOCAL_DB_NAME, LEGACY_DB_NAME]) {
      await new Promise<void>((resolve) => {
        try {
          const req = indexedDB.deleteDatabase(name);
          req.onsuccess = () => resolve();
          req.onerror = () => resolve();
          req.onblocked = () => resolve();
        } catch {
          resolve();
        }
      });
    }
  }

  applyThemeToDom('dark');
  applyLocaleToDom('en');
  notifyListeners();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('jk-local-data-cleared'));
  }
}
