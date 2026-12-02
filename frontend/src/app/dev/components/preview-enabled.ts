/**
 * The component preview exists outside production, or in production when the build ran with
 * `ENABLE_COMPONENT_PREVIEW=1`. The page has no request-time APIs, so with Cache Components it
 * is prerendered and this is decided when `next build` runs.
 */
export function isComponentPreviewEnabled(
  env: { NODE_ENV?: string; ENABLE_COMPONENT_PREVIEW?: string } = process.env,
): boolean {
  return env.NODE_ENV !== 'production' || env.ENABLE_COMPONENT_PREVIEW === '1';
}
