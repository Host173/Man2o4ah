# Travel Platform

A platform to plan, book and share trips.

## Stack

- NestJS (backend API)
- MongoDB Atlas with Mongoose
- Next.js (App Router) frontend
- TypeScript

## Repository structure

```
project-root/
├── backend/            NestJS app
├── frontend/           Next.js app
├── docs/
│   ├── ai/             AI skills: skills/travel-platform/ (coding agents), chat-skill/ (chat assistants)
│   ├── requirements/
│   ├── api/
│   ├── database/       data model, class and ER diagrams
│   └── DECISIONS.md    every project decision
├── ai-prompts/         one AI prompt log per member
├── AGENTS.example.md   template for your own (gitignored) agent file
├── AI_PROMPTS.txt      pointer to ai-prompts/
├── README.md
├── .env.example
├── .gitignore
├── .gitattributes
└── .nvmrc
```

There is no root `package.json`. Each app has its own.

## Prerequisites

- Node.js: the version in `.nvmrc` (`nvm use`)
- npm (ships with Node.js)
- A MongoDB Atlas cluster, or any MongoDB 7+ **replica set** (bookings use transactions, which need a replica set; a single standalone `mongod` does not work)
- Optional, only to test payments: a Stripe account in test mode and the [Stripe CLI](https://docs.stripe.com/stripe-cli)

## Setup

1. Clone the repository.
2. Copy the `backend/.env` block of `.env.example` into `backend/.env` and fill it in (see [Environment](#environment)).
3. Copy the `frontend/.env.local` block of `.env.example` into `frontend/.env.local`.
4. Install and seed, in `backend/`, in this order (every seed is safe to re-run):

   ```bash
   npm ci
   npm run seed:reference
   npm run seed:admin
   npm run seed:demo
   ```

   `npm ci` also downloads Chromium for the E-ticket PDFs (Playwright). In `frontend/`, run `npm ci`.

### Environment

Values never go in the README or in git; `.env` files are gitignored.

**`backend/.env`**

| Variable | Required | What it is and how to get it |
|---|---|---|
| `MONGODB_URI` | yes | MongoDB connection string. Atlas: Database → Connect → Drivers, copy the `mongodb+srv://` string, put the database user's password in it, and add your IP under Network Access (IP access list). |
| `JWT_ACCESS_SECRET` | yes | Signs the login cookies. Any long random string: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `PORT` | no (default `4000`) | Port of the API. |
| `FRONTEND_URL` | no (default `http://localhost:3000`) | The only origin CORS allows. |
| `PLATFORM_CURRENCY` | no (default `USD`) | The single platform currency, a 3-letter uppercase code. |
| `UPLOAD_DIR` | no (default `uploads`) | Folder for uploaded images, served under `/uploads`. |
| `FXRATES_API_KEY` | no | FXRatesAPI key (ITN-18); the API works without one at low volume. |
| `FX_AUTO_REFRESH` | no (default `true`) | `false` = never fetch exchange rates (offline development). |
| `STRIPE_SECRET_KEY` | only for payments | A **test-mode** key, `sk_test_…` (Stripe Dashboard → Developers → API keys, sandbox). A live key is rejected at start-up. |
| `STRIPE_WEBHOOK_SECRET` | only for payments | `whsec_…`, printed by `stripe listen`. `npm run dev:stripe` sets it for you. |
| `SEED_ADMIN_EMAIL` | for `seed:admin` and `seed:demo` | Email of the admin account (ACC-18; there is no admin registration). |
| `SEED_ADMIN_PASSWORD` | for `seed:admin` and `seed:demo` | Its password: 8-72 characters, a letter and a digit. |
| `DEMO_PASSWORD` | for `seed:demo` | Shared password of every demo account; same rule. |

**`frontend/.env.local`**

| Variable | Required | What it is |
|---|---|---|
| `BACKEND_URL` | yes | Where the frontend sends `/api` and `/uploads`, e.g. `http://localhost:4000`. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | no (Milestone 2) | Stripe publishable test key, `pk_test_…`. |

## Run

- Backend: `npm run start:dev` in `backend/`
- Backend with Stripe test payments: `npm run dev:stripe` in `backend/`
  - Runs `npm run start:dev` and the Stripe CLI webhook forwarder (`stripe listen`) in one terminal, so test payments confirm bookings. It passes the listener's webhook secret to the backend for you.
  - Needs the [Stripe CLI](https://docs.stripe.com/stripe-cli) installed (`winget install Stripe.StripeCLI` on Windows) and `stripe login` run once.
  - `STRIPE_SECRET_KEY` (an `sk_test_` key) still comes from `backend/.env`.
  - Not testing payments? Plain `npm run start:dev` is enough.
- Frontend: `npm run dev` in `frontend/`

## URLs

- API: http://localhost:4000/api
- Swagger: http://localhost:4000/api/docs
- OpenAPI JSON: http://localhost:4000/api/docs-json
- Health: http://localhost:4000/api/health
- Frontend: http://localhost:3000

## Testing in Swagger

1. Start the backend (`npm run start:dev`, or `npm run dev:stripe` to confirm payments) and open http://localhost:4000/api/docs.
2. Log in with `POST /api/auth/login` ("Try it out", body `{ "email": "...", "password": "..." }`). The browser keeps the login cookie, so every later call in Swagger is authenticated. `GET /api/auth/me` shows who you are; `POST /api/auth/logout` logs out.
3. Use the admin (`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`) or a demo account from [Demo data](#demo-data) (password: your `DEMO_PASSWORD`).
4. Every endpoint's summary starts with its requirement ID (e.g. `FLT-22`), and endpoints are grouped by tag.

Try this first, per area:

- **Book a flight** (as `sara@example.com`): `GET /api/flights/search` → `POST /api/flight-bookings` (quote) → `POST /api/flight-bookings/hold` (10-minute hold) → `GET /api/bookings/{type}/{id}/policies` → `POST /api/bookings/{type}/{id}/accept-policies` → `POST /api/payments`. Confirming the payment needs `npm run dev:stripe` running and Stripe's test card `4242 4242 4242 4242` (any future date, any CVC); then `GET /api/flight-bookings/{id}` shows it confirmed and `GET /api/flight-bookings/{id}/e-ticket` downloads the E-ticket.
- **Book a hotel**: `GET /api/hotels/search` → `GET /api/hotels/{id}/rooms/available` → `POST /api/hotel-bookings` → policies and payment as above.
- **Itineraries**: `POST /api/itineraries` → `POST /api/itineraries/{id}/days` → `GET /api/itineraries/{id}/budget-summary`.
- **Blog**: `POST /api/posts` → `GET /api/posts` → `POST /api/posts/{id}/comments`.
- **Moderators** (e.g. `nile.mod@example.com`): `GET /api/airlines/{id}/flights`, `GET /api/flights/{id}/bookings`.
- **Admin**: `GET /api/admin/accounts`, `POST /api/admin/moderators`.

## Tests

In `backend/` (tests use an in-memory MongoDB replica set and never touch Atlas or Stripe; no `.env` is needed):

| Command | What it runs |
|---|---|
| `npm test` | unit, integration and API tests |
| `npm run test:e2e` | the end-to-end journeys on the whole app |
| `npm run verify` | everything CI runs: format, lint, typecheck, tests with coverage (≥ 80% per service file), E2E, build |
| `npm run test:audit` | the Swagger audit (TST-02); manual, not in CI |
| `npm run test:stress` | the stress and concurrency suite (TST-03); manual, not in CI |
| `npm run openapi:export` | regenerates `docs/api/openapi.json` from the app |

## API reference

- Swagger UI: http://localhost:4000/api/docs (the course evaluates the backend through it).
- The OpenAPI document of the release: [`docs/api/openapi.json`](docs/api/openapi.json), regenerated with `npm run openapi:export` in `backend/`.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Start-up hangs, then `MongoServerSelectionError` / `querySrv` timeout | Atlas refuses your IP: add it under Network Access (IP access list) in Atlas, and check the user and password in `MONGODB_URI`. |
| `MONGODB_URI is not set. Add it to backend/.env (see .env.example).` (or the same for `JWT_ACCESS_SECRET`, or a Stripe key message) | A required variable is missing or invalid in `backend/.env`; see [Environment](#environment). The file must be in `backend/`, not the repo root. |
| `EADDRINUSE: address already in use :::4000` | Another process uses port 4000: stop it, or set `PORT` in `backend/.env`. |
| `seed:demo` fails to log in as the admin, or finds no airports/cities | Seeds ran in the wrong order: run `seed:reference`, then `seed:admin`, then `seed:demo` (all re-runnable). |
| `npm run dev:stripe` exits, or payments never confirm | The Stripe CLI is missing or not logged in: install it and run `stripe login` once; check `STRIPE_SECRET_KEY` is an `sk_test_` key. |

## Workflow

- `main` holds milestone releases; `develop` is for integration.
- Branch, commit and pull request rules: see [Team rules](#team-rules).
- Open PRs into `develop`; the team leader reviews them.
- Commits use Conventional Commits, for example `feat(flights): ...`.
- Never commit `.env` files.
- AI prompts are logged per member: see [AI setup](#ai-setup).

## Quality gates

Every pull request into `develop` or `main`, and every push to those branches, runs the CI pipeline (`.github/workflows/ci.yml`). Only the app(s) you changed are checked.

| Gate | Backend | Frontend |
| --- | --- | --- |
| Format | Prettier check, never writes | Prettier check, never writes |
| Lint | `oxlint`, 0 errors | ESLint, 0 errors |
| Typecheck | `npm run typecheck` | `npm run typecheck` |
| Tests and coverage | all tests pass; at least 80% line coverage on `src/modules/**/*.service.ts` | no tests yet |
| E2E journeys | all journeys pass (`npm run test:e2e`, part of `npm run verify`) | no tests yet |
| Build | `npm run build` | `npm run build` |
| Security | `npm audit --omit=dev --audit-level=high` | same |

Checks on the whole repository, on pull requests only:

- The branch name is `<type>/<ID>-<description>`, with type one of `feature`, `fix`, `chore`, `docs`, `test`, `refactor`.
- The PR title contains a requirement ID.
- No secret is found in the PR's history (gitleaks).
- The author's prompt log (`ai-prompts/<first name>.txt`) has at least one new entry, and no existing line in `ai-prompts/` is removed or changed (the logs are append-only).

A PR from `develop` into `main` (a milestone release) is exempt from the branch name and title rules.

**Run `npm run verify` in each app you changed before pushing.** It runs the same gates as CI, in the same order, and stops at the first failure. Use `npm run format` to fix formatting.

Branch and PR title example:

- Branch: `feature/FLT-22-seat-hold`
- Title: `FLT-22: seat hold`

**Each PR is linked to its issue automatically.** A workflow reads the ticket key from the branch name (or the PR title) and adds `Closes #<issue>` to the PR description, so the PR shows on the issue and the issue closes when the PR is merged into `develop`. If no issue matches, it leaves a comment instead.

**AI review.** Copilot reviews every PR automatically against the project's rules (`.github/copilot-instructions.md`); read its comments and fix what's real. For an important PR (contracts, inventory, holds, payments), the team leader can ask for a deeper review by commenting `@claude review this` on it. Claude reads the project skill first and posts its review on the PR; it never pushes commits.

**Copilot summary automation.** `.github/workflows/copilot-pr-review.yml` uses the shared skill in `.github/skills/man2o4ah-pr-review/` when a same-repository PR is opened, its title/description/base is edited, or new commits are pushed. It updates one bot-owned summary, without executing PR code, approving or merging. Fork PRs are excluded. The existing Copilot ruleset and manual Claude review are unchanged.

To enable it, the paying user creates a fine-grained personal access token with **Copilot Requests** permission and adds it as the Actions repository secret **`COPILOT_REVIEW_TOKEN`** (Settings → Secrets and variables → Actions). Its owner's Copilot allowance pays for reviews; the workflow never falls back to the repository owner's token or the Claude credential. Do not paste the token into prompts or files. The workflow must be merged into the base branch before it can run there. CI/approval in the comment are a snapshot, not a merge authorization.

**A PR merges only when CI is green and the team leader approves.**

## Team rules

These rules bind every change, by a person or an agent. The details are in the project skill (`docs/ai/skills/travel-platform/`), and every decision is in [`docs/DECISIONS.md`](docs/DECISIONS.md).

### Ownership
- Each package (one per member) owns whole modules, backend and pages. You only change modules your package owns; another module's data is reached through its service, a port or an event. See the skill's `references/modules.md`.
- The data model in [`docs/database/`](docs/database/) is frozen. A change goes through the team leader as its own PR (doc, diagram, schema and index test together).
- If something isn't decided, ask the team leader. Don't guess.

### Git
1. Branch from the latest `develop`, one ticket per branch: `<type>/<ID>-<description>` (type: `feature`, `fix`, `chore`, `docs`, `test`, `refactor`), e.g. `feature/FLT-22-seat-hold`.
2. Never commit or push to `develop` or `main` directly.
3. Never branch from another ticket's branch. If you need another ticket's code, start after it's merged; if you only need its interface, start now against a fake.
4. Keep your branch current by merging `develop` into it (no rebase, no force-push).
5. Push your branch at least once a day.
6. Commits: Conventional Commits ending in the requirement ID, e.g. `feat(flights): add seat hold (FLT-22)`.
7. PRs target `develop`, titled `<ID>: <description>`, with the template filled in. They merge when CI is green and the team leader approves, with a merge commit (not squash). Delete the branch afterwards.
8. At each milestone the team leader merges `develop` into `main` and tags `m1` / `m2`.

### Tests
- No PR without tests. The ticket lists the levels it needs: unit, integration (in-memory MongoDB), API (Supertest), E2E.
- Test first (test commit before code commit) where the ticket says **TDD: required**: pricing, refunds, status changes, inventory, budgets, lockout, and every bug fix.
- Tests never touch Atlas. Never weaken, skip or delete a test to make a suite pass.

### AI
- Copy `AGENTS.example.md` to your own tool's file (see "AI setup" below).
- Every prompt is logged in your own file in `ai-prompts/` (your agent does it). Never paste secrets, tokens or connection strings into an AI tool.

## AI setup

1. **Instructions:** copy `AGENTS.example.md` to your tool's file at the repo root (`CLAUDE.md` for Claude Code, `AGENTS.md` for Codex, Cursor, Copilot agents and most others, `GEMINI.md` for Gemini CLI) and fill in "About me". These files are gitignored, so they're yours.
2. **Project skill:** `docs/ai/skills/travel-platform/`. Your agent reads `SKILL.md` first (your instruction file tells it to). Claude Code users can also install it as a native skill:
   - Windows (cmd, repo root): `mkdir .claude\skills` then `mklink /J .claude\skills\travel-platform docs\ai\skills\travel-platform`
   - macOS/Linux (repo root): `mkdir -p .claude/skills && ln -s ../../docs/ai/skills/travel-platform .claude/skills/travel-platform`
3. **Prompt log:** `ai-prompts/<your first name>.txt`. Your agent appends one entry per prompt. For chat tools without access to the repo, add material prompts by hand.
4. **Chat assistants** (Claude, ChatGPT, Gemini): use the chat skill `docs/ai/chat-skill/SKILL.md`, one file with all the project knowledge. Paste `docs/ai/chat-skill/chat-instructions.txt` into the tool's instructions field (custom GPT, Gemini Gem, Claude project) and upload `SKILL.md` as knowledge. On Claude you can also add it as a skill.

## Database

- The data model lives in `docs/database/` (`data-model.md` is the source of truth; class and ER diagrams are next to it). Mongoose schemas in `backend/src/modules/*/schemas/` are written from it, and `backend/test/db/indexes.spec.ts` fails if a collection's indexes drift from it.
- Seed the reference data (countries, cities, airports, attractions, currencies) from `backend/seed-data/*.csv`: with `MONGODB_URI` set in `backend/.env`, run `npm run seed:reference` in `backend/`. It validates every reference before writing and is safe to re-run.
- Create the admin account (ACC-18; there is no admin registration): set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `backend/.env`, then run `npm run seed:admin` in `backend/`. It creates the admin only if no account has that email, never changes an existing account, and is safe to re-run.
- Tests use an in-memory MongoDB replica set and never touch Atlas. The first test run downloads a MongoDB binary, so it can take a few minutes.

### Demo data

Graders try the platform in Swagger UI, so an empty database is not much use. `seed:demo` (PLT-08) fills it with a small demo world. Run the three seeds in this order, in `backend/`:

```bash
npm run seed:reference
npm run seed:admin
npm run seed:demo
```

- Set `DEMO_PASSWORD` in `backend/.env` first (8-72 characters, a letter and a digit). It is the password of every demo account below; use the value of `DEMO_PASSWORD` in your `backend/.env`. The seed also needs the `SEED_ADMIN_*` variables, because it logs in as the admin.
- It creates 3 airlines, 4 hotels and their moderators, flights on every route for the next 14 days (each with Economy and Business cabins, First on Dubai to New York) and rooms available for the next 90 days, plus three regular users.
- It goes through the public HTTP API, so every rule of every module applies. It never touches the reference data and never creates the admin.
- It is re-runnable: a second run creates nothing (a run on a later day only adds that day's new flights). `npm run seed:demo -- --verbose` lists every skipped item.
- Bookings, payments, reviews, itineraries and posts are not seeded: create them while you test.

| Account | Role | Provider |
|---|---|---|
| `nile.mod@example.com` | airline moderator | Nile Air (`NA`) |
| `gulf.mod@example.com` | airline moderator | Gulf Wings (`GW`) |
| `euro.mod@example.com` | airline moderator | Euro Connect (`EC`) |
| `nileview.mod@example.com` | hotel moderator | Nile View Hotel (Cairo) |
| `marina.mod@example.com` | hotel moderator | Marina Bay Suites (Dubai) |
| `thames.mod@example.com` | hotel moderator | Thames Court (London) |
| `seine.mod@example.com` | hotel moderator | Seine Garden (Paris) |
| `sara@example.com` | user (preferred currency EGP) | none |
| `omar@example.com` | user | none |
| `lina@example.com` | user | none |
