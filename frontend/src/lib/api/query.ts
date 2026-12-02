export type QueryValue =
  string | number | boolean | null | undefined | (string | number)[];

/** `path?k=v&…`. Skips undefined, null and ''; arrays become repeated keys; appends to an existing `?`. */
export function withQuery(
  path: string,
  params?: Record<string, QueryValue>,
): string {
  if (!params) return path;
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      for (const v of value) if (v !== '') qs.append(key, String(v));
    } else if (value !== undefined && value !== null && value !== '') {
      qs.append(key, String(value));
    }
  }
  const s = qs.toString();
  if (!s) return path;
  if (!path.includes('?')) return `${path}?${s}`;
  return path.endsWith('?') || path.endsWith('&')
    ? `${path}${s}`
    : `${path}&${s}`;
}
