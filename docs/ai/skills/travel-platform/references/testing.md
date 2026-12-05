# Testing

Backend and frontend test patterns. Decisions: `docs/DECISIONS.md` §12.

## Contents
1. The four levels
2. When TDD is required
3. Test design techniques
4. Integration tests on the in-memory database
5. Faking other modules and external services
6. API tests
7. E2E flows
8. Files, names, commands, coverage
9. Frontend tests (FE-82)

## 1. The four levels

| Level | What it tests | When written | Tools |
|---|---|---|---|
| Unit | one function or class, no database, fakes for dependencies | with the feature | Vitest |
| Integration | one module's service with the real in-memory MongoDB (queries, indexes, transactions, concurrency) | with the feature | Vitest, `@nestjs/testing`, mongodb-memory-server |
| API | one endpoint over HTTP: success, 400/401/403/404/409, exact response shape | with the feature | Vitest, Supertest |
| E2E | a whole user journey across modules, several scenarios per flow | end of each sprint, then on every PR | Vitest, Supertest |

**No PR without tests.** The ticket says which levels it needs.

## 2. When TDD is required

Test first (the test commit comes **before** the code commit, so it's visible in history) for precise business rules:
- pricing (infant 10%, baggage per segment), refund tiers, budget totals and conversion
- booking status transitions, inventory (`SeatInventory`, `RoomNightInventory`)
- lockout, and any rule with an exact number in the requirement
- **every bug fix:** first a failing test that reproduces the bug

Elsewhere (CRUD, wiring) tests come in the same PR as the code. Tickets mark it as **"TDD: required"**.

## 3. Test design techniques

- **Boundary values:** test at the edges, e.g. password length 7/8, day 60/61, hold age 9:59/10:00, a refund tier at exactly `daysBefore` and one day less.
- **Equivalence classes:** one test per group that behaves the same (adult, child, infant), not one per value.
- **Decision tables:** every combination of conditions (which refund tier applies for each number of days left).
- **State transitions:** every allowed status change works and every illegal one is rejected (refunding an unpaid booking).
- **Negative tests:** wrong input, wrong user (404), wrong role (403), not logged in (401).

## 4. Integration tests on the in-memory database

`createTestApp` (`backend/test/support/test-app.ts`) starts a one-node in-memory replica set (transactions work), builds your module with the production app wiring (`configureApp`), and waits for every index. It returns `{ app, moduleRef, connection, http, close }`. Tests **never** touch Atlas or read `.env`.
```ts
let t: TestApp;
beforeAll(async () => {
  t = await createTestApp({
    imports: [FlightsModule],                                                            // your module, real
    override: (b) => b.overrideProvider(ReferenceDataService).useValue(fakeReferenceData), // other modules, fake
  });
}, HOOK_TIMEOUT);
beforeEach(() => clearCollections(t.connection));                                        // no leftover data
afterAll(() => t.close(), HOOK_TIMEOUT);
```
Pitfalls and their fixes:
- **Leftover data** makes results depend on test order: wipe collections in `beforeEach`.
- **Indexes are built in the background:** `createTestApp` already waits for the indexes. A test that builds its own module must `await Model.init()` before relying on a unique index, or a duplicate slips through and the test passes wrongly.
- **Concurrency tests:** fire with `Promise.allSettled` and assert the **invariant** (exactly 5 succeeded, counters add up), never which request won or the order.
- **Scope:** only your own module is real; fake the others, or your test breaks whenever they change.
- The first run downloads the MongoDB binary (CI caches it).

## 5. Faking other modules and external services

- **Other modules:** `overrideProvider(XService).useValue({ method: vi.fn() })`, shaped exactly like the real service's public methods. Ports: provide a fake under the port's token.
- **Before the other module exists:** write the fake from the contract in `docs/database/data-model.md` §4 and §6 (inventory methods, ports, events). Replace it with the real one at integration time.
- **Stripe and FXRatesAPI** sit behind adapter classes in their modules; tests swap the adapter, never call the network. Webhooks are tested by calling the handler with a constructed event (and a test for a bad signature).
- **Time:** `vi.useFakeTimers()` / `vi.setSystemTime()` for holds, expiry and "today" rules.
- **Events:** override `AppEvents` with `new FakeEvents()` (`backend/test/support/fake-events.ts`) and assert `fake.payloadsOf(Events.X)`.

## 6. API tests

Supertest against the real Nest app (in-memory DB, fakes for external services):
```ts
await request(app.getHttpServer()).post('/api/flight-bookings/hold').set('Cookie', userCookie).send(body)
  .expect(409).expect(res => expect(res.body.code).toBe('SEATS_UNAVAILABLE'));
```
Log in with `const u = await loginAs(t.connection, 'user')` (`backend/test/support/auth.ts`; any role, moderators get a `providerId`) and send `.set('Cookie', u.cookie)`. `loginAs` creates a real user and session and signs the token the way the auth guard expects.

Cover: the success response shape (no `passwordHash`, correct pagination shape), 400 with field `details`, 401 without a cookie, 403 with the wrong role, 404 for another user's resource (ACC-11), 409 for conflicts. Assert the status and the **code**, never the message wording.

## 7. E2E flows

`backend/test/e2e/<journey>.e2e-spec.ts`, one file per journey, several scenarios each (happy path, cancel with refund, hold expiry, failed payment then retry, sold out). Written at the end of each sprint for the flows built so far, then kept as regression tests on every PR. Steps whose module isn't merged yet use fakes. Keep E2E to the important journeys; edge cases belong in lower levels.

## 8. Files, names, commands, coverage

- Unit, integration and API tests sit next to the code: `<name>.spec.ts` (unit/integration), `<name>.controller.spec.ts` or `<name>.api.spec.ts` (API). E2E in `backend/test/e2e/`.
- Commands: `npm test`, `npm run test:cov`, `npm run verify` (CI's full set).
- Coverage: **every** `src/modules/**/*.service.ts` file needs ≥ 80% lines on its own (per file). Coverage of the rest is reported.
- Never weaken, skip or delete a test to make a suite pass. Changing a test is fine only when the specified behaviour changed.

## 9. Frontend tests (FE-82)

- Run `npm ci` in **both** apps and `npx playwright install chromium` in `frontend/` (Linux: `--with-deps chromium`). No Atlas, Stripe or FX credentials are needed. Node follows `.nvmrc`.
- In `frontend/`, `npm test` runs Vitest and Testing Library. `test/example.test.tsx` demonstrates labelled inputs, keyboard interaction and submission; `test/setup.ts` installs matchers and cleanup. Existing Node-only tests keep their `@vitest-environment node` directive.
- `npm run verify` runs formatting, lint, typecheck, unit/component tests, a production browser-test build, the ISR gate and Chromium tests. `build:e2e` fixes the build-time API rewrite to the isolated backend, not a local development backend.
- Playwright owns the backend on **127.0.0.1:4100** and the built frontend on **localhost:3000**. Keep those ports free; it refuses to reuse existing servers. The backend reuses `createFullApp`: reference/demo data, a separate in-memory MongoDB replica set, real modules and fake Stripe/FX gateways. It never reads backend `.env`. Its private readiness/payment routes are registered only by the browser-test harness, not `AppModule`.
- Each role has a setup project that logs in through the real frontend `/api/auth/login` rewrite and writes ignored `e2e/.auth/<role>.json` cookies. Public fixture accounts live in `e2e/support/accounts.ts`; never use real credentials or commit auth state.
- Put page tests in `e2e/pages/<page>.spec.ts`, journeys in `e2e/journeys/<flow>.spec.ts`. Import **`test` and `expect` from `../support/fixtures`**, not directly from Playwright. `test.use({ role: 'user' })` selects cookies; the default is a guest. `api` uses that same role and exposes typed helpers for flights/cabins, rooms/availability, holds, posts and itineraries. Switch roles with separate fixture contexts, not another user's resource IDs.

```ts
import { expect, test } from '../support/fixtures';

test.use({ role: 'user' });
test('opens the page with real API data', async ({ page, api }) => {
  const post = await api.createPost({ title: 'Test trip', body: 'Test draft', status: 'draft' });
  expect(post).toHaveProperty('_id');
  await page.goto('/'); // Replace with the page implemented by your ticket.
});
```

- Every page test must navigate to a real frontend page. The automatic fixture rejects console errors/uncaught errors, horizontal overflow at **375, 768 and 1280 px**, and **serious/critical WCAG A/AA axe violations**. It installs the test Stripe.js replacement before navigation; payment tests select a decline with `sessionStorage.setItem('stripe-test-outcome', 'failed')`, otherwise confirmation delivers a successful webhook through the fake gateway. No external Stripe script or keys are used.
- FE-51's `/dev/error` route is available only behind the existing component-preview gate and requires a user session; Playwright enables `ENABLE_COMPONENT_PREVIEW=1` only for its frontend server. Its page test calls `expectedError.expectNext()` immediately before triggering the intentional client render error. The fixture consumes only that exact error on that route, once per call, and fails if it is not seen; all unexpected errors and all other tests retain the zero-error gate (owner agreement: DECISIONS.md §12).
- For an intentional HTTP failure, scope `test.use({ expectedNetworkErrors: [{ url: '/api/auth/login', status: 401 }] })` to the tests that require it. The default is an empty list. `url` may be a path string on the app (exact pathname match, query ignored) or a both-ends-anchored `RegExp` (`^...$` without multiline or top-level alternation; unanchored patterns are rejected at test startup) matched against the failing pathname on `http://localhost:3000`. Optional `method` restricts matching to the HTTP method recorded from failed responses (if no recorded failure matches `url` and `status`, entries with `method` do not match), and `required: true` fails teardown if no matching failure occurred. Only Chromium's failed-resource console entry matching the configured rule is excluded; continue asserting the response and UI behavior. Unrelated console/page errors still fail, and FE-51's one-shot guard and missing-error assertion remain active (owner agreement: DECISIONS.md §12).
- Console-gate RegExp self-tests stub a dedicated `/api/__console-gate-regex-probe/` path on their diagnostic page so HTTP status does not depend on login redirects or future public pages. They navigate the fixture-managed page before assertions and close the diagnostic page in `finally`; the matcher and automatic page checks remain unchanged.
- Run one page: `npm run build:e2e`, then `npm run test:e2e -- e2e/pages/example.spec.ts`. Role setup dependencies run automatically. The guest example asserts the real proxy redirect using HTTP until FE-11 provides a login page; it does not invent a login screen.
- FE-52's `e2e/pages/component-preview.spec.ts` uses the same automatic checks and exercises a real dialog. `build:e2e` sets `ENABLE_COMPONENT_PREVIEW=1` for the isolated browser-test build only; a normal production `npm run build` without that flag keeps `/dev/components` at 404. Do not deploy the browser-test build.
- `npm run check:isr` reads production Next manifests. An implemented `/blog/[id]`, `/authors/[id]` or `/explore/[id]` must support on-demand generation with positive revalidation (including already generated IDs), or the gate fails. **Approved foundation staging policy:** routes not implemented yet print `PENDING (page not built yet)`; they are not claimed as ISR. Their later page tickets must satisfy the gate.
- CI runs Vitest, this build/ISR gate and Chromium without secrets; backend changes also trigger browser tests. Failures upload the Playwright HTML report, screenshots and traces (not cookie-state files).
- The frontend temporarily pins Vite, PostCSS and source-map-js through overrides to compatible versions already installable by the backend; the package mirror advertised newer releases whose tarballs returned 404. Remove/update these pins only with a successful clean install and both test suites.
