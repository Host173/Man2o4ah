/** The backend origin for server-side code (api-contract.md §1–2). Never sent to the browser. */
export function backendUrl(): string {
  return (process.env.BACKEND_URL ?? 'http://localhost:4000').replace(
    /\/+$/,
    '',
  );
}
