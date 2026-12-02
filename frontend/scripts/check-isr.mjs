import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const ISR_ROUTES = ['/blog/[id]', '/authors/[id]', '/explore/[id]'];

/**
 * @param {Record<string, string>} appRoutes
 * @param {{
 *   routes: Record<string, { srcRoute?: string | null, initialRevalidateSeconds: number | false }>,
 *   dynamicRoutes: Record<string, { fallback: string | null | false, fallbackRevalidate?: number | false }>
 * }} prerender
 */
export function checkIsr(appRoutes, prerender) {
  const pending = [];
  for (const route of ISR_ROUTES) {
    if (!Object.values(appRoutes).includes(route)) {
      pending.push(route);
      continue;
    }
    const dynamic = prerender.dynamicRoutes[route];
    if (!dynamic || ![null, 'blocking'].includes(dynamic.fallback)) {
      throw new Error(`${route} exists but is not an on-demand ISR route`);
    }
    if (
      typeof dynamic.fallbackRevalidate !== 'number' ||
      !Number.isFinite(dynamic.fallbackRevalidate) ||
      dynamic.fallbackRevalidate <= 0
    ) {
      throw new Error(
        `${route} needs a positive ISR interval for on-demand pages`,
      );
    }
    const generated = Object.values(prerender.routes).filter(
      (entry) => entry.srcRoute === route,
    );
    if (
      generated.some(
        (entry) =>
          typeof entry.initialRevalidateSeconds !== 'number' ||
          !Number.isFinite(entry.initialRevalidateSeconds) ||
          entry.initialRevalidateSeconds <= 0,
      )
    ) {
      throw new Error(
        `${route} has generated pages without a positive ISR interval`,
      );
    }
  }
  return pending;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const appRoutes = JSON.parse(
    await readFile('.next/app-path-routes-manifest.json', 'utf8'),
  );
  const prerender = JSON.parse(
    await readFile('.next/prerender-manifest.json', 'utf8'),
  );
  const pending = checkIsr(appRoutes, prerender);
  for (const route of ISR_ROUTES) {
    console.log(
      `${pending.includes(route) ? 'PENDING (page not built yet)' : 'PASS ISR'}: ${route}`,
    );
  }
}
