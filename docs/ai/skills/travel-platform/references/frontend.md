# Frontend (Next.js 16 App Router)

Each package builds its own pages in Milestone 2 (`modules.md` §1). Shared pieces (layout, header, `components/ui/`, `lib/api`, `lib/auth`, `proxy.ts`) are built once by the package that owns them per its ticket; don't create a second version.

How frontend code connects to the backend is in `api-contract.md`; read it too. Visual rules come from `/DESIGN.md`.

## Contents
1. Setup and commands
2. Route map
3. Server vs Client Components
4. Getting data
5. Auth in the frontend (proxy.ts, current user, role pages)
6. Rendering strategy per page (graded: be able to justify it)
7. Forms and validation
8. UI states and shared components
9. Styling and DESIGN.md
10. Metadata
11. Stripe payment page
12. Don'ts

## 1. Setup and commands

The app already exists (`frontend/`, created without Tailwind). Libraries are added by the tickets that need them: `react-hook-form zod @hookform/resolvers @stripe/stripe-js @stripe/react-stripe-js`, dev `openapi-typescript`.
Run: `npm run dev` (:3000) · Build: `npm run build` · Lint: `npm run lint` (ESLint) · Format: `npm run format` · Typecheck: `npm run typecheck` (generates Next's route types first) · All CI checks: `npm run verify` · API types: `npm run api:types`.
Cache Components are **off**: `next.config.ts` leaves `cacheComponents` unset (one consistent caching model for the team; §6 relies on route segment config). `src/proxy.ts` rewrites API/uploads requests using the runtime `BACKEND_URL` (api-contract.md §1), so the same standalone artifact works in staging and after promotion.
`npm run api:types` regenerates `src/lib/api/schema.d.ts` from the committed `docs/api/openapi.json` (the backend does not need to run); `src/lib/api/schema.test.ts` fails when the committed file is stale.
`next dev` writes a version-matched `AGENTS.md` section that points to the docs bundled in `node_modules/next/`. Prefer those docs over memory.

## 2. Route map

```
src/
  proxy.ts                      # silent refresh, deny-by-default redirect, x-current-path
  app/
    layout.tsx  page.tsx (home)  not-found.tsx  error.tsx  global-error.tsx
    (auth)/login  (auth)/register  (auth)/change-password  (auth)/forgot-password  (auth)/reset-password
    legal/  no-access/
    flights/page.tsx  flights/[id]/page.tsx
    hotels/page.tsx   hotels/[id]/page.tsx
    book/flight/page.tsx  book/flight/[id]/pay  book/flight/[id]/confirmed
    book/hotel/page.tsx   book/hotel/[id]/pay   book/hotel/[id]/confirmed
    bookings/page.tsx  bookings/flights/[id]  bookings/hotels/[id]
    account/  notifications/
    itineraries/page.tsx  itineraries/[id]/page.tsx
    explore/page.tsx  explore/[id]/page.tsx
    blog/page.tsx  blog/[id]/page.tsx  blog/[id]/edit  blog/new  blog/mine
    authors/[id]/page.tsx
    moderator/airline/layout.tsx (role backstop)  page.tsx  profile/  policies/  flights/  flights/new  flights/[id]
    moderator/hotel/layout.tsx (role backstop)    page.tsx  profile/  policies/  rooms/  rooms/[id]  calendar/  reservations/
    admin/layout.tsx (role backstop)  page.tsx  accounts/  accounts/new-moderator  providers/  providers/new  bookings/  reports/  audit-logs/
    dev/components/             # FE-52, off in production builds
  components/ui/                # DESIGN.md primitives (FE-52)
  components/<feature>/
  lib/routes.ts                 # roles, landing pages, safeNext, public routes
  lib/auth.ts                   # getCurrentUser, requireUser, requireRole (server only)
  lib/api/ server.ts client.ts errors.ts query.ts types.ts schema.d.ts (generated)
  lib/format.ts                 # FE-64
```
Files are kebab-case; components are PascalCase exports. Route folders use URL words, not requirement IDs.

## 3. Server vs Client Components

- Default is a Server Component: fetch data, check auth, render HTML.
- Add `'use client'` only on the smallest component that needs state, effects, event handlers, browser APIs, or `useRouter`/`useSearchParams`/`usePathname`.
- Pattern: `page.tsx` (server) loads data and renders `<XxxClient initial={data} />` for the interactive part.
- Never import `lib/api/server.ts` or `lib/auth.ts` into a client file (`server-only` will fail the build, as intended).
- Props from server to client must be serializable (no class instances, no functions except Server Actions).
- `params` and `searchParams` are Promises: `const { id } = await params;`. Type them explicitly: `{ params: Promise<{ id: string }> }`.

## 4. Getting data

- Page data: in the Server Component via `serverFetch` (api-contract.md §5). No `useEffect` fetching for initial page data.
- User actions (like, book, save): Client Component → `apiFetch` → on success `router.refresh()` to re-run the server parts, or update local state.
- Search pages keep all criteria in the URL. The form pushes a new URL and the page reads `searchParams`. This makes back, refresh and sharing work (GEN-14) and preserves criteria when filtering (FLT-15).
- Flight search URL (FE-62a; FE-02 reads exactly this): `/flights?from=CAI&to=DXB&depart=YYYY-MM-DD[&return=YYYY-MM-DD]&adults=N&children=N&infants=N[&cabin=economy|premium_economy|business|first]`. `adults`, `children` and `infants` are always present, `return` only for round trips, `cabin` only when chosen; airports are IATA codes from the airport list. Build and read it only with `buildFlightSearchUrl` / `parseFlightSearch` (`components/search/flight-search.ts`); the page maps `depart`/`return`/`cabin` to the API's `date`/`returnDate`/`cabinClass`.
- Search forms use `TripSearch` (`components/search/trip-search.tsx`): `variant="hero"` on Home, `variant="compact"` with `initialFlights={parseFlightSearch(await searchParams)}` on results pages. Don't build another search form.
- Run independent fetches in parallel: `const [a, b] = await Promise.all([...])`.

## 5. Auth in the frontend

Built in FE-81. The frontend only avoids rendering pages the user can't use; the backend checks every request.

- **Deny by default.** `src/lib/routes.ts` lists the *public* pages (`PUBLIC_ROUTES`, `isPublicPath`); every other path needs a session. A new public page is added to that list on purpose. `/blog/new`, `/blog/mine` and `/blog/<id>/edit` are protected.
- **`src/proxy.ts`** (no JWT decoding, no role decisions, no database):
  - always forwards `x-current-path: <path><search>` to the app (overwriting any client value);
  - **silent refresh**: no `access_token` but a `refresh_token` → `POST /api/auth/refresh` (5 s timeout). 2xx → the new cookies go to the browser *and* into this render's `cookie` header. 401 → the backend's clearing `Set-Cookie` headers are passed on and the request continues as a guest with `reason=expired`. Network error/other status → cookies kept, guest for this request;
  - a guest on a non-public path gets a 307 to `/login?next=<path>&reason=…`.
- **`src/lib/auth.ts`** (server only): `getCurrentUser()` (`/auth/me`, React `cache`; 401 → `null`, other errors rethrow), `requireUser({ allowPasswordChange? })` and `requireRole(...roles)`. They redirect to `/login?next=<x-current-path>&reason=expired` (no user), `/change-password` (`mustChangePassword`), `/no-access` (wrong role, FE-50). `next` always goes through `safeNext` (same-site relative paths only, never an auth page).
- **Browser actions on an already-open page:** `/api` is rewritten before page-auth logic; it is never redirected to login or silently refreshed by `proxy.ts`. `apiFetch` refreshes once on `401 NOT_AUTHENTICATED` (the access cookie expired) or `401 TOKEN_EXPIRED`, sharing concurrent refreshes and retrying the action at most once. Only refresh 401 means an expired session; server/network failures remain retryable errors without a client redirect (api-contract.md §5).
- **Call `requireUser()` or `requireRole(...)` at the top of every protected `page.tsx`.** Layouts don't re-run on client navigation. `src/app/page-guards.test.ts` fails the build's tests for a protected page without one.
- **Role backstops:** `app/admin/layout.tsx`, `app/moderator/airline/layout.tsx`, `app/moderator/hotel/layout.tsx` call `requireRole('<role>')`, so a wrongly-roled user bounces even if a page forgets its check.
- **No current user in the root layout** (or any layout above public pages): reading cookies or calling `getCurrentUser()` there makes every page dynamic and breaks the ISR pages (blog post, author, public itinerary). The header's user menu (FE-61) loads the user itself; Client Components get the user as props.
- Login and logout forms are Client Components calling `apiFetch('/auth/login', …)`, then `router.replace(safeNext(next) ?? landingFor(me.role))` and `router.refresh()` (FE-11, FE-61).
- Hide actions the user can't do (moderator buttons, owner-only edit) based on `me`; the backend still blocks them.

## 6. Rendering strategy per page (project PDF §9)

| Page | Strategy | How (cacheComponents off) |
|---|---|---|
| Blog post `blog/[id]`, author `authors/[id]`, public itinerary `explore/[id]` | ISR / static | `export const revalidate = 300;` `export async function generateStaticParams() { return []; }` Fetch with `cache: 'force-cache', next: { revalidate: 300, tags: ['post:<id>'] }`. **Don't** read cookies, headers or searchParams here. Likes, comments and the report button are client islands that fetch their own fresh data. |
| Blog list/search, public itinerary search, flight/hotel search, user bookings, private itinerary, moderator/admin dashboards | Dynamic SSR | `serverFetch` (no-store) and/or `await searchParams` makes the page dynamic automatically. |
| Blog editor, itinerary editor | Dynamic SSR + Client | Server page loads and authorizes; a `'use client'` editor handles interaction. |
| Likes and comments | Client Components | `apiFetch` plus optimistic UI. |

After an author publishes, edits or deletes a post (or changes an itinerary's visibility), call a Server Action that runs `revalidatePath('/blog/' + id)` (or `/explore/` + id, `/authors/` + authorId) so the static page updates immediately. Server Actions also verify the user before acting.
Be ready to explain each choice in the oral defense: public, rarely changing content uses ISR (fast, SEO); anything per-user or query-driven is dynamic.

## 7. Forms and validation

- `react-hook-form` + `zodResolver(schema)`; schemas live in `lib/validation/<feature>.ts` and mirror the backend DTO limits (requirements give the numbers).
- Show field errors under each input (GEN-02). On submit, map `ApiError.details` with `setError(field, { message })`; show `ApiError.message` for non-field errors.
- Disable the submit button while pending. Keep entered data on error (GEN-16).
- Money input and display: users see `12.50`; the API uses minor units (`totalMinor`). Convert only in `lib/format.ts`, using the currency's minor units.

## 8. UI states and shared components

- `loading.tsx` (or `<Suspense fallback>`) on every data-heavy route; `error.tsx` (`'use client'`, `reset` button) per area; `not-found.tsx` for 404s.
- `EmptyState` for lists and searches with no results (GEN-04), with a helpful next action.
- `ConfirmDialog` before delete, cancel, block, suspend or deactivate (GEN-03). For cancellations it shows the refund preview first.
- `Pagination` driven by the `page` search param, page size 10 (GEN-05).
- `Countdown` from `holdExpiresAt` on payment pages.
- Toasts for success and failure feedback (GEN-16). Notification bell with unread count in the header (GEN-01).
- Flight times always rendered with the airport's `timeZone` (GEN-06).
- Images (GEN-08): uploads go through `ImageUploader` + `uploadFile` (`lib/api/upload.ts`: field `file`, one image per request, progress, same 401 refresh as `apiFetch`); the parent refreshes its list after each upload or removal (`router.refresh()`). Show images with `ImageGallery`.

## 9. Styling and DESIGN.md

Before writing any UI, read `/DESIGN.md` and use its tokens, components and layout rules. Put primitives it defines in `components/ui/` and reuse them; don't restyle per page (GEN-17).
If `DESIGN.md` doesn't exist yet: plain CSS modules with semantic HTML and accessible labels. Don't install Tailwind, a component library or invent a brand; the styling stack is decided together with `DESIGN.md` (team leader).
Responsive (GEN-16): build mobile-first; check 375 px, 768 px and 1280 px.

## 10. Metadata

Public pages export `metadata` or `generateMetadata` (title and description; for posts, the title and an excerpt). Private pages set a plain title. Metadata only works in Server Components.

## 11. Stripe payment page

```tsx
'use client';
const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!);   // module scope, created once
export function PayStep({ clientSecret, returnPath }: { clientSecret: string; returnPath: string }) {
  return <Elements stripe={stripePromise} options={{ clientSecret }}><PayForm returnPath={returnPath} /></Elements>;
}
function PayForm({ returnPath }: { returnPath: string }) {
  const stripe = useStripe(); const elements = useElements();
  async function onPay() {
    if (!stripe || !elements) return;
    const { error } = await stripe.confirmPayment({ elements, redirect: 'if_required',
      confirmParams: { return_url: window.location.origin + returnPath } });
    if (error) { /* show error.message; the user may retry until the hold expires */ return; }
    /* poll GET /api/<type>-bookings/:id until status === 'confirmed', then show confirmation */
  }
  return (<form onSubmit={(e) => { e.preventDefault(); onPay(); }}><PaymentElement /><button disabled={!stripe}>Pay</button></form>);
}
```

## 12. Don'ts

- `middleware.ts`, `next/router`, `getServerSideProps`, or the `pages/` directory. These are old patterns; use the App Router and `next/navigation`.
- Synchronous `params`, `searchParams` or `cookies()`.
- Calling `http://localhost:4000` from the browser. Always use `/api/...`.
- Tokens or user objects in `localStorage` or `sessionStorage`; reading cookies in client JS.
- `'use client'` on whole pages "to make it work". Find the interactive leaf.
- Trusting frontend checks for security, or computing prices the backend will charge.
