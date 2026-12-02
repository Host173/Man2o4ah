'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api/client';
import { withQuery } from '@/lib/api/query';
import type { Paginated, Schemas } from '@/lib/api/types';
import styles from './airport-combobox.module.css';

type Airport = Schemas['AirportResponseDto'];
type City = Schemas['CityResponseDto'];

export type AirportOption = {
  code: string;
  name: string;
  cityName?: string;
  countryCode: string;
};

export type AirportComboboxProps = {
  id: string;
  label: string;
  /** Selected IATA code, or `null`. */
  value: string | null;
  onChange: (code: string | null) => void;
  error?: string;
  placeholder?: string;
  /** Every edit of the text (lets the form tell "typed but not chosen" from "empty"). */
  onTextChange?: (text: string) => void;
  /** Focus left the field; `text` is what is typed when nothing is selected. */
  onBlur?: (state: { text: string; value: string | null }) => void;
  /** `bare` drops the field box (the hero search pill draws it). */
  appearance?: 'boxed' | 'bare';
  className?: string;
};

export const MIN_QUERY_LENGTH = 2;
export const SEARCH_DEBOUNCE_MS = 250;
const MAX_OPTIONS = 8;
const MAX_CITIES = 3;

// Names of airports seen in this tab, so a code from the URL or a swap shows its name.
const airportNames = new Map<string, string>();

function regionName(countryCode: string): string {
  try {
    return (
      new Intl.DisplayNames(['en'], { type: 'region' }).of(countryCode) ??
      countryCode
    );
  } catch {
    return countryCode;
  }
}

function selectedText(code: string): string {
  const name = airportNames.get(code);
  return name ? `${name} (${code})` : code;
}

/** Wraps the first case-insensitive match of `query` in `<mark>`. */
function highlight(text: string, query: string): ReactNode {
  const at = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <mark className={styles.mark}>{text.slice(at, at + query.length)}</mark>
      {text.slice(at + query.length)}
    </>
  );
}

/** Airports matched directly first, then the matched cities' airports; unique codes, at most 8. */
function mergeResults(
  direct: Airport[],
  cities: City[],
  cityAirports: Airport[][],
): AirportOption[] {
  const cityNames = new Map(cities.map((city) => [city._id, city.name]));
  const seen = new Set<string>();
  const options: AirportOption[] = [];
  for (const airport of [...direct, ...cityAirports.flat()]) {
    if (seen.has(airport._id) || options.length >= MAX_OPTIONS) continue;
    seen.add(airport._id);
    options.push({
      code: airport._id,
      name: airport.name,
      cityName: cityNames.get(airport.cityId),
      countryCode: airport.countryCode,
    });
  }
  return options;
}

async function searchAirports(
  query: string,
  signal: AbortSignal,
): Promise<AirportOption[]> {
  const [airports, cities] = await Promise.all([
    apiFetch<Paginated<Airport>>(
      withQuery('/airports', { q: query, limit: MAX_OPTIONS }),
      { signal },
    ),
    apiFetch<Paginated<City>>(
      withQuery('/cities', { q: query, limit: MAX_CITIES }),
      { signal },
    ),
  ]);
  const matchedCities = cities.items.slice(0, MAX_CITIES);
  const cityAirports = await Promise.all(
    matchedCities.map((city) =>
      apiFetch<Paginated<Airport>>(
        withQuery('/airports', { cityId: city._id, limit: MAX_OPTIONS }),
        { signal },
      ).then((page) => page.items),
    ),
  );
  return mergeResults(airports.items, matchedCities, cityAirports);
}

type Status = 'idle' | 'loading' | 'done' | 'error';

/**
 * Airport picker (FLT-02): a WAI-ARIA combobox with a listbox popup. Searches airports by code
 * or name and adds the airports of matching cities. The value is always an airport from the
 * list, or `null` while the text doesn't match a chosen airport.
 */
export function AirportCombobox({
  id,
  label,
  value,
  onChange,
  error,
  placeholder,
  onTextChange,
  onBlur,
  appearance = 'boxed',
  className,
}: AirportComboboxProps) {
  const autoId = useId();
  const listboxId = `${id}-listbox-${autoId}`;
  const errorId = `${id}-error`;
  const optionId = (index: number) => `${listboxId}-option-${index}`;

  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<AirportOption[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // Re-renders once a selected code's name has been looked up.
  const [, setNamesVersion] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestRef = useRef<AbortController | null>(null);

  const cancelSearch = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    requestRef.current?.abort();
    requestRef.current = null;
  };

  useEffect(() => cancelSearch, []);

  // A code that arrived from the URL or a swap: look up its name once.
  useEffect(() => {
    if (!value || airportNames.has(value)) return;
    const controller = new AbortController();
    apiFetch<Paginated<Airport>>(
      withQuery('/airports', { q: value, limit: MAX_OPTIONS }),
      { signal: controller.signal },
    )
      .then((page) => {
        const match = page.items.find((airport) => airport._id === value);
        if (!match) return;
        airportNames.set(match._id, match.name);
        setNamesVersion((v) => v + 1);
      })
      .catch(() => {
        // The code alone is still a valid, readable value.
      });
    return () => controller.abort();
  }, [value]);

  const runSearch = (q: string) => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setStatus('loading');
    searchAirports(q, controller.signal).then(
      (results) => {
        // An older, slower response must never replace a newer one.
        if (requestRef.current !== controller) return;
        for (const option of results)
          airportNames.set(option.code, option.name);
        setOptions(results);
        setQuery(q);
        setActive(-1);
        setStatus('done');
      },
      () => {
        if (requestRef.current !== controller) return;
        setOptions([]);
        setQuery(q);
        setStatus('error');
      },
    );
  };

  const handleTextChange = (next: string) => {
    setText(next);
    onTextChange?.(next);
    if (value !== null) onChange(null);
    cancelSearch();
    setOptions([]);
    setActive(-1);
    const q = next.trim();
    if (q.length < MIN_QUERY_LENGTH) {
      setStatus('idle');
      setOpen(false);
      return;
    }
    setQuery(q);
    setStatus('loading');
    setOpen(true);
    timerRef.current = setTimeout(() => runSearch(q), SEARCH_DEBOUNCE_MS);
  };

  const select = (option: AirportOption) => {
    cancelSearch();
    airportNames.set(option.code, option.name);
    setText('');
    setOpen(false);
    setActive(-1);
    setStatus('idle');
    setOptions([]);
    onTextChange?.('');
    onChange(option.code);
  };

  const close = () => {
    setOpen(false);
    setActive(-1);
  };

  const hasPopupContent = options.length > 0 || status !== 'idle';
  const expanded = open && hasPopupContent;

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const count = options.length;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        if (!hasPopupContent) return;
        event.preventDefault();
        if (!open) setOpen(true);
        if (count === 0) return;
        const step = event.key === 'ArrowDown' ? 1 : -1;
        const from = active < 0 ? (step === 1 ? -1 : count) : active;
        setActive((from + step + count) % count);
        return;
      }
      case 'Enter': {
        if (expanded && active >= 0 && options[active]) {
          event.preventDefault();
          select(options[active]);
        }
        return;
      }
      case 'Escape': {
        if (expanded) {
          event.preventDefault();
          close();
        } else if (text || value !== null) {
          event.preventDefault();
          cancelSearch();
          setText('');
          setStatus('idle');
          setOptions([]);
          onTextChange?.('');
          if (value !== null) onChange(null);
        }
        return;
      }
      case 'Tab':
        close();
        return;
    }
  };

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    // Focus moving into the popup (the Retry button) keeps it open.
    if (rootRef.current?.contains(event.relatedTarget as Node | null)) return;
    close();
    onBlur?.({ text: value === null ? text : '', value });
  };

  const retry = () => {
    inputRef.current?.focus();
    setOpen(true);
    runSearch(query);
  };

  let message = '';
  if (expanded && status === 'loading') message = 'Searching…';
  else if (expanded && status === 'done' && options.length === 0)
    message = `No airports match "${query}"`;
  else if (expanded && status === 'error') message = "Couldn't load airports";

  const inputValue = value !== null ? selectedText(value) : text;

  return (
    <div
      ref={rootRef}
      className={[styles.field, appearance === 'bare' && styles.bare, className]
        .filter(Boolean)
        .join(' ')}
    >
      <label htmlFor={id} className={`${styles.label} type-label`}>
        {label}
      </label>
      <div className={styles.control}>
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          className={styles.input}
          value={inputValue}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={listboxId}
          aria-activedescendant={
            expanded && active >= 0 ? optionId(active) : undefined
          }
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          data-invalid={error ? '' : undefined}
          onChange={(event) => handleTextChange(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          onFocus={() => {
            if (value === null && hasPopupContent) setOpen(true);
          }}
        />
        <div className={styles.popup} data-open={expanded ? '' : undefined}>
          <ul
            id={listboxId}
            role="listbox"
            aria-label={`${label} airports`}
            className={styles.listbox}
            hidden={!expanded || options.length === 0}
          >
            {options.map((option, index) => (
              <li
                key={option.code}
                id={optionId(index)}
                role="option"
                aria-selected={index === active}
                className={styles.option}
                data-active={index === active ? '' : undefined}
                onMouseDown={(event) => event.preventDefault()}
                onMouseMove={() => setActive(index)}
                onClick={() => select(option)}
              >
                <span className={styles.optionName}>
                  <span className={styles.code}>
                    {highlight(option.code, query)}
                  </span>
                  {' · '}
                  {highlight(option.name, query)}
                </span>
                <span className={`${styles.place} type-caption`}>
                  {[option.cityName, regionName(option.countryCode)]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              </li>
            ))}
          </ul>
          <div aria-live="polite" className={`${styles.status} type-body-sm`}>
            {message}
          </div>
          {expanded && status === 'error' && (
            <div className={styles.retry}>
              <Button onClick={retry}>Retry</Button>
            </div>
          )}
        </div>
      </div>
      {error && (
        <p id={errorId} role="alert" className={`${styles.error} type-body-sm`}>
          {error}
        </p>
      )}
    </div>
  );
}
