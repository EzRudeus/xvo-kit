import {notify} from './notify';
import { useSyncExternalStore } from 'react';
import type { RecentToolEntry } from '../types/tool';
import { STORAGE_KEYS } from './preferences';

export const MAX_RECENT_TOOLS = 50;

const listeners = new Set<() => void>();

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown, message?:string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, JSON.stringify(value));if(message)notify(message);
    }
  } catch {
    if(message)notify('Could not save this change in your browser.',true);
  }
}

function loadFavorites(): string[] {
  const parsed = safeReadJson<unknown>(STORAGE_KEYS.favorites, []);
  if (!Array.isArray(parsed)) return [];
  return Array.from(new Set(parsed.filter((item): item is string => typeof item === 'string' && item.length > 0)));
}

function loadRecents(): RecentToolEntry[] {
  const parsed = safeReadJson<unknown>(STORAGE_KEYS.recents, []);
  if (!Array.isArray(parsed)) return [];
  const valid: RecentToolEntry[] = [];
  const seen = new Set<string>();
  for (const item of parsed) {
    if (
      item &&
      typeof item === 'object' &&
      typeof (item as RecentToolEntry).slug === 'string' &&
      typeof (item as RecentToolEntry).ts === 'number' &&
      !seen.has((item as RecentToolEntry).slug)
    ) {
      seen.add((item as RecentToolEntry).slug);
      const row = item as RecentToolEntry;
      valid.push({ slug: row.slug, ts: row.ts, ...(row.visits && Number.isSafeInteger(row.visits) && row.visits > 1 ? { visits: row.visits } : {}) });
    }
    if (valid.length >= MAX_RECENT_TOOLS) break;
  }
  return valid;
}

let favoritesCache: string[] = loadFavorites();
let recentsCache: RecentToolEntry[] = loadRecents();

function refreshAndNotify(): void {
  favoritesCache = loadFavorites();
  recentsCache = loadRecents();
  for (const l of listeners) l();
}

if (typeof window !== 'undefined') {
  window.addEventListener('jk-local-data-cleared', refreshAndNotify);
}

export function getFavorites(): string[] {
  return favoritesCache;
}

export function isFavorite(slug: string): boolean {
  return favoritesCache.includes(slug);
}

export function toggleFavorite(slug: string): boolean {
  const current = loadFavorites();
  const exists = current.includes(slug);
  const next = exists ? current.filter((s) => s !== slug) : [slug, ...current];
  safeWriteJson(STORAGE_KEYS.favorites, next,exists?'Removed from favorites.':'Added to favorites.');
  favoritesCache = next;
  for (const l of listeners) l();
  return !exists;
}

export function clearFavorites(): void {
  safeWriteJson(STORAGE_KEYS.favorites, [],'Favorites cleared.');
  favoritesCache = [];
  for (const l of listeners) l();
}

export function getRecents(): RecentToolEntry[] {
  return recentsCache;
}

export function recordRecentTool(slug: string, now = Date.now()): RecentToolEntry[] {
  if (!slug) return recentsCache;
  const previous = loadRecents();
  const last = previous.find(entry => entry.slug === slug);
  const current = previous.filter(entry => entry.slug !== slug);
  const visits = last ? (last.visits ?? 1) + Number(now - last.ts > 1000) : 1;
  const next = [{ slug, ts: now, ...(visits > 1 ? {visits} : {}) }, ...current].slice(0, MAX_RECENT_TOOLS);
  safeWriteJson(STORAGE_KEYS.recents, next);
  recentsCache = next;
  for (const l of listeners) l();
  return next;
}

export function clearRecents(): void {
  safeWriteJson(STORAGE_KEYS.recents, [],'Tool history cleared.');
  recentsCache = [];
  for (const l of listeners) l();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useFavorites(): string[] {
  return useSyncExternalStore(subscribe, getFavorites, getFavorites);
}

export function useRecents(): RecentToolEntry[] {
  return useSyncExternalStore(subscribe, getRecents, getRecents);
}

export function replaceFavorites(slugs:string[]) {
  localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify([...new Set(slugs)]));
  refreshAndNotify();
}

export function moveFavorite(slug:string, delta:1|-1) {
  const list=loadFavorites();
  const i=list.indexOf(slug);
  if (i<0 || !list[i+delta]) return;
  [list[i],list[i+delta]]=[list[i+delta],list[i]];
  safeWriteJson(STORAGE_KEYS.favorites,list);
  favoritesCache=list;
  for (const notify of listeners) notify();
}
