import {
  buildFlightSearchUrl,
  parseFlightSearch,
  type FlightSearch,
} from './flight-search';

export const RECENT_SEARCHES_KEY = 'voyara.recentFlightSearches';
export const MAX_RECENT_SEARCHES = 5;
const CHANGE_EVENT = 'voyara:recent-flight-searches';

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function isComplete(s: Partial<FlightSearch>): s is FlightSearch {
  return Boolean(s.from && s.to && s.depart);
}

/** Recent flight searches, newest first. `[]` when storage is unavailable or holds junk. */
export function readRecentSearches(): FlightSearch[] {
  try {
    const raw = storage()?.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((url): url is string => typeof url === 'string')
      .map((url) =>
        parseFlightSearch(new URLSearchParams(url.split('?')[1] ?? '')),
      )
      .filter(isComplete)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

/** Puts a search first (de-duplicated by URL) and keeps the newest five. No-op without storage. */
export function saveRecentSearch(search: FlightSearch): void {
  try {
    const store = storage();
    if (!store) return;
    const url = buildFlightSearchUrl(search);
    const urls = [url, ...readRecentSearches().map(buildFlightSearchUrl)]
      .filter((u, i, all) => all.indexOf(u) === i)
      .slice(0, MAX_RECENT_SEARCHES);
    store.setItem(RECENT_SEARCHES_KEY, JSON.stringify(urls));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // Storage full or blocked: recent searches are a convenience only.
  }
}

let snapshot: { raw: string | null; searches: FlightSearch[] } = {
  raw: null,
  searches: [],
};

function readRaw(): string | null {
  try {
    return storage()?.getItem(RECENT_SEARCHES_KEY) ?? null;
  } catch {
    return null;
  }
}

/** `useSyncExternalStore` snapshot: the same array until storage changes. */
export function getRecentSearchesSnapshot(): FlightSearch[] {
  const raw = readRaw();
  if (raw !== snapshot.raw)
    snapshot = { raw, searches: raw ? readRecentSearches() : [] };
  return snapshot.searches;
}

const EMPTY: FlightSearch[] = [];

/** The server (and hydration) snapshot: nothing, so server and first client render match. */
export function getServerRecentSearchesSnapshot(): FlightSearch[] {
  return EMPTY;
}

/** Calls `onChange` when this or another tab saves a search. */
export function subscribeRecentSearches(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}
