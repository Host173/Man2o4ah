# API contract: how frontend and backend connect

This is the shared layer (decisions: `docs/DECISIONS.md` §17). Changing anything here needs the team leader's approval. The rewrite, the global error filter and the error-code enum are built by the Platform package.

## Contents
1. Topology (rewrites) · 2. Environment variables · 3. Response shapes and error codes · 4. Types from OpenAPI · 5. Frontend fetch helpers · 6. Uploaded images

## 1. Topology

```
Browser ──► Next.js :3000 ──(rewrite /api/*, /uploads/*)──► NestJS :4000 ──► MongoDB Atlas
                  │                                         ├─► Stripe API (secret key)
                  └─(server-side fetch, forwards cookies)──►├─► FXRatesAPI
Stripe ──webhook──► NestJS /api/payments/webhook            
```
- The browser only ever talks to `:3000`. Next rewrites `/api/:path*` and `/uploads/:path*` to the backend, so cookies are first-party and no CORS preflight happens. CORS is still enabled on Nest for direct tools.
- Server Components and Server Actions call the backend directly at `BACKEND_URL` and forward the incoming `cookie` header.

The rewrite lives in `frontend/src/proxy.ts`, before page-auth/refresh logic. It reads `BACKEND_URL` at request time through `lib/env.ts`, not during the build. API requests (including refresh, webhooks and uploads) retain Next's external-rewrite body/header/cookie forwarding without a page-login redirect. This permits testing and promoting the exact same frontend ZIP with a different slot-specific backend origin (PLT-09).

## 2. Environment variables

`backend/.env`
```
PORT=4000
MONGODB_URI=                     # team leader shares it privately (never in git)
FRONTEND_URL=http://localhost:3000
JWT_ACCESS_SECRET=               # node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...  # printed by `stripe listen`
PLATFORM_CURRENCY=USD
FXRATES_API_KEY=                 # optional; the API works without it at low volume
UPLOAD_DIR=uploads
SEED_ADMIN_EMAIL=  SEED_ADMIN_PASSWORD=
```
`frontend/.env.local`
```
BACKEND_URL=http://localhost:4000
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
```
Only `NEXT_PUBLIC_*` reaches the browser. Never prefix a secret with it.
Each variable is added to `.env.example` by the ticket that first needs it (today's `.env.example` only has what exists). `BACKEND_URL` replaces the scaffold's `NEXT_PUBLIC_API_URL` when the rewrite is added.

### SMTP (GEN-01-B)

Backend-only names: `SMTP_ENABLED`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`,
`SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, `SMTP_TEST_INBOX`.
`SMTP_ENABLED` defaults to disabled and accepts only `true`/`false`; disabled
SMTP has no effect on in-app alerts and does not enqueue or backfill notification-event mail. ACC-02 verification deliveries are queued transactionally even while disabled and start when SMTP is enabled; expired requests require resend.
When enabled, require a host, integer port 1-65535, `SMTP_SECURE=true|false`,
and a single valid sender mailbox; auth user/password must both be set or both
absent. Production requires TLS (implicit TLS or mandatory STARTTLS).
Enabled non-production requires a valid test inbox: both To and SMTP envelope
recipients go exclusively there, with no actual account address in headers/body.
Use a local SMTP sink or the team's private test-inbox settings, never real user
delivery in development. Configure through ConfigService; never log credentials,
raw SMTP replies or inbox data. Tests override transport and never read `.env`.
ACC-02 adds public `GET /api/auth/verify-email?token=...` and `POST /api/auth/resend-verification` `{ email }`, both 204 on success. A pending account is created together with its delivery. Links expire after 24 hours, are single-use, and resend invalidates earlier links. Valid resend input always returns 204 without disclosing whether an eligible account exists. Verification links use the existing `FRONTEND_URL` and API rewrite; no new environment variable is needed. No password-reset endpoint is added.

## 3. Response shapes

**Success:** the resource JSON itself (no `{ data: … }` wrapper). IDs keep Mongo's field name `_id` (a 24-hex string in JSON; reference data uses its dataset id, such as `"CAI"`). Don't rename to `id`; `.lean()` results then need no mapping. Instants are ISO-8601 UTC strings (`2026-12-01T12:30:00.000Z`). Calendar dates (`DateOnly` in the database) travel as `YYYY-MM-DD` strings in requests and responses, converted with `common/dates`. Money keeps the data model's names and minor units: `{ totalMinor: 12550, currency: 'USD' }`, `priceMinor`, `amountMinor`; the frontend formats it (`lib/format.ts`). Enum values are the data model's lowercase values (`pending_payment`).

**List:**
```json
{ "items": [], "page": 1, "limit": 10, "total": 42, "totalPages": 5 }
```
Query params: `page`, `limit`, `sortBy`, `sortOrder=asc|desc`, plus filters named after fields (`minPrice`, `maxPrice`, `status`, `role`, `q` for keyword).

**Error** (every non-2xx response, produced by `AllExceptionsFilter`):
```json
{
  "statusCode": 409,
  "code": "SEATS_UNAVAILABLE",
  "message": "Not enough seats left in Economy",
  "details": [{ "field": "passengers", "message": "..." }],
  "path": "/api/flight-bookings/hold",
  "timestamp": "2026-11-20T10:00:00.000Z"
}
```
`details` is present for validation errors (400 `VALIDATION_FAILED`), one entry per field. The frontend shows `details` next to form fields (GEN-02) and `message` in a toast or alert.

Codes live in **one enum**, `backend/src/common/errors/error-codes.ts`: PascalCase keys in code (`ErrorCode.SeatsUnavailable`), UPPER_SNAKE values on the wire (`"SEATS_UNAVAILABLE"`). The data model's "Fails with" columns name the keys. Starting set: `VALIDATION_FAILED`, `NOT_AUTHENTICATED`, `TOKEN_EXPIRED`, `SESSION_EXPIRED`, `INVALID_CREDENTIALS`, `ACCOUNT_LOCKED`, `ACCOUNT_SUSPENDED`, `PASSWORD_CHANGE_REQUIRED`, `FORBIDDEN_ROLE`, `NOT_FOUND`, `EMAIL_TAKEN`, `SEATS_UNAVAILABLE`, `ROOMS_UNAVAILABLE`, `CAPACITY_BELOW_RESERVED`, `CONCURRENT_CHANGE`, `AVAILABILITY_HAS_RESERVATIONS`, `ROOM_HAS_RESERVATIONS`, `ROOM_WAS_RESERVED`, `OVERLAPS_RESERVATION_OR_BLOCK`, `HOLD_EXPIRED`, `INVALID_STATUS_TRANSITION`, `POLICIES_NOT_ACCEPTED`, `BAD_SIGNATURE`, `UNSUPPORTED_CURRENCY`, `RATES_UNAVAILABLE`, `ALREADY_REPORTED`, `ALREADY_REVIEWED`, `ACTIVE_BOOKINGS_EXIST`, `LIMIT_EXCEEDED`, `INVENTORY_CORRUPTED` (500; an inventory invariant broke, should never happen), `CONFLICT` (409 with no specific code, including a duplicate key), `REQUEST_FAILED` (any other 4xx with no specific code), `INTERNAL_ERROR` (500, unexpected). A new code is added to the enum (and this list) in the same PR that first uses it. Tests assert the status and the code, never the message.

ACC-02 error additions: `EMAIL_NOT_VERIFIED` (403 on flight/hotel holds for new unverified registrations) and `INVALID_VERIFICATION_LINK` (400 for an expired, replaced, consumed or forged verification link). Malformed verification/resend DTOs use `VALIDATION_FAILED`. Legacy/admin-created accounts keep booking access; demo users registered through the guest API still need verification.

## 4. Types

The OpenAPI spec is the contract. The frontend generates its types from it; nobody hand-writes duplicate interfaces.
```bash
# frontend: regenerates src/lib/api/schema.d.ts from the committed docs/api/openapi.json
npm run api:types
```
Use them through `src/lib/api/types.ts` (`Schemas['FlightResponseDto']`, `Me`, `Role`, `Paginated<T>`). Re-run after the backend exports a changed spec and commit the regenerated file in the same PR; `schema.test.ts` fails when it is stale.

## 5. Frontend fetch helpers (the only ways to call the backend)

All live in `frontend/src/lib/api/`. Paths start with `/` and omit `/api`. Every failure is an `ApiError`; there is a 10 s timeout.

**`ApiError`** (`errors.ts`): `statusCode` (0 for network errors), `code` (`ErrorCode`: the backend codes plus client-only `NETWORK_ERROR`, `UNKNOWN_ERROR`), `message`, `details: { field, message }[]` (always an array), `path?`, `fieldErrors()`. `isApiError(e, code?)`.
```ts
try { await apiFetch('/auth/register', { method: 'POST', json: values }); }
catch (e) { if (isApiError(e, 'VALIDATION_FAILED')) Object.entries(e.fieldErrors()).forEach(([f, m]) => setError(f, { message: m })); else throw e; }
```

**`serverFetch<T>(path, { method?, json?, body?, headers?, signal? })`** (`server.ts`, server only): per-user Server Components, Server Actions, route handlers. Forwards the incoming cookies, always `no-store`, does not refresh (proxy.ts did).
```ts
const bookings = await serverFetch<Paginated<Booking>>(withQuery('/flight-bookings', { page }));
```

**`publicFetch<T>(path, { revalidate, tags? })`** (`server.ts`, server only): ISR/static public pages. No cookies, never calls `cookies()`/`headers()`, `force-cache` with `next: { revalidate, tags }`.
```ts
const post = await publicFetch<Post>(`/posts/${id}`, { revalidate: 300, tags: [`post:${id}`] });
```

**`apiFetch<T>(path, { method?, json?, body?, headers?, signal? })`** (`client.ts`, Client Components): same origin `/api<path>`. On `401 TOKEN_EXPIRED` or `401 NOT_AUTHENTICATED` it calls `POST /api/auth/refresh` once (shared by concurrent calls) and retries once. The browser removes the access cookie after 15 minutes, so a still-live refresh session normally sees `NOT_AUTHENTICATED`, not `TOKEN_EXPIRED` (auth.md §2/§5). Only a refresh **401** throws `SESSION_EXPIRED`; other HTTP failures preserve the refresh response's `ApiError`, and network/timeout failures throw `NETWORK_ERROR`. No retry of the original request follows a failed refresh, but a later action may refresh again. Other API errors (including `SESSION_EXPIRED`, invalid login credentials and role failures) do not trigger refresh. One-shot stream bodies are not retried. A `FormData` body gets no content-type (the browser sets the boundary). It never redirects (FE-66 turns `SESSION_EXPIRED` into "go to login").
```ts
await apiFetch(`/posts/${id}/like`, { method: 'POST' }); router.refresh();
```

**`withQuery(path, params)`** (`query.ts`): skips `undefined`/`null`/`''`, repeats keys for arrays, appends to an existing `?`.
```ts
withQuery('/flights/search', { from: 'CAI', to: 'DXB', page: 2, cabin: undefined }); // '/flights/search?from=CAI&to=DXB&page=2'
```

In Server Components: a 404 `ApiError` means `notFound()`; anything else bubbles to `error.tsx`. Sessions are handled by `requireUser`/`requireRole` (frontend.md §5).

## 6. Uploaded images

The backend returns URLs like `/uploads/abc.jpg`; they work same-origin through the rewrite. Render them with `<Image src={url} unoptimized … />` or a plain `<img>`. Next 16 refuses to optimize images from local/private IPs by default, so don't fight that in dev.
