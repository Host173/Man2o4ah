# Azure deployment (PLT-09)

## What is deployed

- `develop` deploys the GitHub `development` environment.
- `main` deploys `production`.
- A separate **Deploy branch to development** manual workflow can temporarily replace both existing development apps with one selected repository branch. Production has no manual branch override.
- Each environment has its own Linux backend App Service, Node.js 26 frontend App Service, deployment identity and Azure Container Registry (ACR). Use separate App Service plans to isolate compute.
- The backend image includes Chromium, its Linux dependencies and the bundled PDF fonts. A plain Node.js ZIP does not provision this runtime.
- The frontend is a standalone Next.js build with `public` and `.next/static` included. `NEXT_OUTPUT_STANDALONE=1` enables this build only; local development and the isolated browser suite retain their existing behavior. API/uploads routing reads the runtime backend origin rather than baking it into the ZIP.
- MongoDB stays on Atlas. Separate web apps do not isolate data if they use the same database. This workflow does not change the recorded shared-database arrangement.

## One-time Azure setup

Create these resources before the first deployment; the workflow does not create paid infrastructure.

1. Prepare both backend apps for classic Linux single-container hosting (sidecars disabled) and both frontend apps for the built-in Node.js 26 runtime. An existing code-hosted backend must be reconfigured for containers; do not assume its previous Node startup configuration provisions Chromium.
2. Create one ACR per environment. For the `AcrPush`/`AcrPull` setup below, use registry RBAC permission mode, not the repository ABAC permission mode. Keep the registry admin user disabled.
3. Give each environment's user-assigned GitHub deployment identity:
   - `Website Contributor` on its two web apps.
   - `AcrPush` and `Reader` on its registry. `Reader` permits the workflow's registry metadata lookup; `AcrPush` alone only grants image pull/push.
4. Enable a separate system-assigned identity on each backend web app. Give that identity `AcrPull` on its environment's registry and configure the app's `acrUseManagedIdentityCreds` setting to `true`. ACR must accept ARM audience authentication tokens. The runtime identity does not need push permission.
5. Set both `PORT=8080` and `WEBSITES_PORT=8080` on each backend; do not retain an old code-hosting port override. The workflow's image deployment targets the classic single-container model, not sidecars.
6. On each backend, set `WEBSITES_ENABLE_APP_SERVICE_STORAGE=true` and `UPLOAD_DIR=/home/uploads` for direct deployment. Linux custom containers do not enable persistent storage by default. Keep uploads outside the deployed image. Before enabling slot releases, migrate uploads to a shared Azure Files mount as described below.
7. Enable HTTPS Only and Always On on both apps. Start with one backend instance; scheduled jobs run inside that process.
8. Allow each backend's outbound addresses in the appropriate Atlas project's IP access list. Recheck the list when changing App Service tiers or recreating apps.

See Microsoft's [custom-container configuration](https://learn.microsoft.com/en-us/azure/app-service/configure-custom-container) for the container, identity, port and storage settings. Creating resources alone does not grant permission to assign Azure roles.

### Application settings

Set secrets privately in Azure, never in the repository or PR.

- Backend: `MONGODB_URI`, `JWT_ACCESS_SECRET`, `FRONTEND_URL`, and the feature settings from [the environment example](../.env.example). Keep Stripe in test mode. Use the intended database name explicitly in the connection configuration.
- Frontend: `BACKEND_URL` matching that environment's backend, `NODE_ENV=production`, and any required public feature settings. Set `SCM_DO_BUILD_DURING_DEPLOYMENT=false`: the ZIP already contains the built runtime.
- Both URLs must be HTTPS origins without a trailing slash. The browser continues to call `/api/*` and `/uploads/*` through the frontend; do not point development at the production backend.

CD sets the backend startup command to `node dist/main.js` and the frontend command to `env HOSTNAME=0.0.0.0 node server.js`. Do not use the development server or `next start` for the standalone package.

On direct releases, CD reapplies the non-secret production-mode, port, upload-storage and frontend/backend URL settings above, disables remote frontend builds and disables the component preview. Slot releases configure staging and retain the live slot's sticky origin settings. The CLI suppresses settings output so existing secret values are not printed. Future `NEXT_PUBLIC_*` client settings must be provided at frontend build time too; setting them only in Azure does not rebuild browser bundles.

## GitHub environments and OIDC

Create `development` and `production` under repository Settings > Environments.

- Allow only the `develop` branch in `development` and only `main` in `production`.
- Leave required reviewers and wait timers disabled for automatic deployment. This does not remove branch protection or PR checks.
- Add a federated credential to each environment's Azure deployment identity, using the exact GitHub repository owner, repository and **Environment** entity name. If Azure asks for numeric owner/repository IDs, obtain them from the GitHub repository API. Use the current owner after a repository transfer; the subject must match GitHub's actual OIDC claims, including immutable IDs where enabled.

Add these **secrets to each environment**:

| Secret                  | Value                                                                         |
| ----------------------- | ----------------------------------------------------------------------------- |
| `AZURE_CLIENT_ID`       | That environment's deployment identity Client ID, not its Principal/Object ID |
| `AZURE_TENANT_ID`       | Directory tenant ID associated with the subscription                          |
| `AZURE_SUBSCRIPTION_ID` | Subscription containing the target resources                                  |

Add these **variables to each environment**, not shared production defaults:

| Variable                                  | Value                                           |
| ----------------------------------------- | ----------------------------------------------- |
| `AZURE_BACKEND_APP`                       | Exact backend App Service name                  |
| `AZURE_BACKEND_RESOURCE_GROUP`            | Backend app's resource group                    |
| `AZURE_FRONTEND_APP`                      | Exact frontend App Service name                 |
| `AZURE_FRONTEND_RESOURCE_GROUP`           | Frontend app's resource group                   |
| `AZURE_CONTAINER_REGISTRY`                | ACR resource name, not a URL                    |
| `AZURE_CONTAINER_REGISTRY_RESOURCE_GROUP` | Registry's resource group                       |
| `BACKEND_URL`                             | Backend HTTPS origin, without a trailing slash  |
| `FRONTEND_URL`                            | Frontend HTTPS origin, without a trailing slash |

The three resource-group values may be the same. Supplying them explicitly avoids subscription-wide resource discovery with the resource-scoped deployment identity.

Application database/JWT/Stripe secrets are not needed by GitHub builds. Registry pushes use short-lived Azure authentication; backend image pulls use the backend's runtime identity. Frontend ZIP deployment cleans its application directory; user uploads belong only on the backend's persistent storage.

Optional environment variables controlling the deployment mechanism:

- `AZURE_DEPLOYMENT_SLOT`: leave unset for the existing direct/bootstrap path. Set to `staging` only after **all** slot prerequisites below are verified. If set, a failed slot preflight/release never falls back to direct deployment.
- `AZURE_UPLOAD_DIR`: defaults to `/home/uploads` in the direct/bootstrap path. Set to `/mount/uploads` after migrating and validating the shared Azure Files upload mount, before enabling slots.

## Pipeline and verification

1. Existing CI runs formatting, lint, type checks, tests, coverage, browser journeys and audits. It also builds the backend image, imports its compiled application with fixture configuration (without bootstrapping Nest or connecting a database), and verifies Chromium can print a PDF with the bundled font module available. The frontend job checks standalone output after its isolated browser tests.
2. Automatic CI calls the reusable `Azure CD` workflow only after its `ci-ok` gate succeeds on a **push** to `develop` or `main`. The separate manual development workflow resolves a selected branch to a full SHA, reuses both app CI jobs at that SHA, and calls CD only after those checks succeed. PR CI and ordinary manual CI runs cannot deploy. Keeping the workflow ref on `develop` for manual releases preserves the existing environment restriction; `workflow_run` would instead use the repository's default-branch ref.
3. CD checks out the exact successful CI commit, builds and smoke-tests the backend image, and builds the frontend. The exact source SHA is embedded in the image/ZIP and returned as `X-Backend-Release`/`X-Frontend-Release`; the runtime `BACKEND_URL` selects the backend without rebuilding the frontend. Backend health headers read the loaded configuration through `ConfigService` on each request, including settings supplied by an environment file. CD does not deploy isolated `build:e2e` output.
4. Before authenticating to Azure, it checks that the commit is still the source branch head, including the selected branch for a manual release. Superseded releases are logged and skipped rather than deploying a revision that moved during CI. Manual and automatic development releases share the same destination-environment concurrency group; production has a separate group. The lock names remain `azure-develop` and `azure-main` so older in-flight releases share them too. GitHub keeps at most one running and one pending release per group, replaces older pending releases and does not guarantee queue order.
5. The backend image is pushed with the commit tag, then Docker Buildx inspects that exact remote tag to resolve its immutable digest. The deployed reference always includes the ACR login server and repository (`REGISTRY/man2o4ah-backend@sha256:...`); local Docker `RepoDigests` can contain an unqualified build name and must not be used as the deployment reference. An empty, malformed or failed digest lookup stops deployment. CI regression-tests this publication step without contacting Azure. The frontend ZIP is retained as a workflow artifact for seven days.
6. Smoke checks retry startup and require both direct and frontend-proxied `/api/health` responses to contain `status: "ok"` and `database: "up"`. The frontend root must also return a successful HTTP response. All three probes must identify the matching expected source SHA, so a healthy old process or a frontend still pointing to the old backend does not pass.

Automatic deployment explicitly checks the successful `ci-ok` result with `!cancelled()`. This overrides GitHub Actions' implicit `success()` across skipped dependencies, so an unchanged app skipped by path filtering does not skip CD. Failed/cancelled CI gates, cancelled runs, PRs and ordinary manual CI still cannot deploy.

Local validation, with each app's dependencies installed:

```text
backend: npm run verify
frontend: npm run verify
repository root: docker build --tag man2o4ah-backend:check backend
repository root, Bash: bash .github/scripts/check-backend-image.sh man2o4ah-backend:check
repository root, Bash: bash .github/scripts/test-backend-image-reference.sh
repository root, Bash: bash .github/scripts/test-slot-release.sh
repository root: node --test .github/scripts/test-deployment-workflows.cjs
```

Docker must be running in Linux-container mode. The container smoke check does not connect to Atlas or write application data.

If an automatic PR run is missing, a maintainer can explicitly run the existing CI workflow against its branch:

```text
gh workflow run ci.yml --ref YOUR_BRANCH
```

Manual **CI** runs always check both apps, regardless of changed paths. They remain checks-only; use the separate workflow below to explicitly request a development deployment. Inspect the resulting run before treating the required `ci-ok` check as satisfied; a successful dispatch request alone does not mean tests passed.

### Temporarily deploy a branch to shared development

This becomes available after the workflow is merged into `develop`. No additional Azure apps, database, GitHub environment or branch-policy changes are needed.

1. Coordinate with the team: this overwrites the two shared development apps at their existing URLs. It uses their existing database, uploads and scheduled jobs, not an isolated preview. Do not select branches with incompatible data changes.
2. Use only a trusted branch in this repository, updated with the current `develop` deployment files. Forks, tags and raw commit SHAs are not accepted as source selectors. Source-controlled build scripts run with development deployment permissions; selecting a branch is an explicit decision to trust its code.
3. Open GitHub **Actions > Deploy branch to development > Run workflow**.
4. Leave **Use workflow from** set to **develop**. Other workflow refs fail before source resolution or cloud access; production remains restricted to successful `main` push CI.
5. In the **branch** input, type the exact branch name, for example `feature/FE-11-login`, then select **Run workflow**. Do not change **Use workflow from** to that feature branch.
6. Follow the run. Its summary records the resolved source branch and full SHA; both apps run their full CI checks at that SHA before CD builds and deploys the same commit. The workflow definitions come from the trusted `develop` workflow revision, not the selected branch. The GitHub environment deployment ref therefore identifies the workflow revision; use the run summary for the application source SHA.
7. If the branch moves while checks/builds run, the release is explicitly skipped before Azure login. Run the workflow again to check and deploy the new head.
8. Restore normal development by running the same workflow with **branch = develop**. A later successful automatic `develop` push deployment also replaces the temporary version. Simultaneous requests are serialized, not an indefinite preview reservation.

The equivalent CLI request is:

```text
gh workflow run deploy-development.yml --ref develop -f branch=feature/FE-11-login
```

Changing the input does not merge the selected branch, alter `develop`, deploy production or isolate application data. No manual deployment can bypass the reused CI checks. A successful dispatch request is not a successful deployment; inspect the CI, deployment and smoke-check results.

Before calling the first cloud release ready, also test login/refresh, an actual flight-ticket or itinerary PDF, the required booking/payment workflows in test mode, and an uploaded image across both a backend restart and a redeployment. Health checks alone do not prove these workflows or upload persistence.

## Slot setup and release behavior

This is opt-in infrastructure, not provisioned by CD. Read-only inspection found the four existing apps on one Linux P0v3 plan with zero slots; that tier supports slots without a plan upgrade. Recheck the live configuration before setup. Slots consume the same plan's CPU/memory and are not compute isolation. Azure Files storage can add charges.

Obtain explicit approval for the exact resource/configuration changes, any storage charges, an upload-maintenance window and live app restarts **before** setup:

1. Deploy this release-aware runtime once through the direct path (`AZURE_DEPLOYMENT_SLOT` unset), after reviewed code is merged normally. Verify matching SHA headers from both apps. The live backend must run as a container; a code-hosted production placeholder is not a valid rollback baseline. Slot release refuses an unhealthy/mismatched/unmarked baseline.
2. Back up existing uploads. Create or choose an approved Azure Storage account with an Azure Files share **per environment**. Copy existing uploads without changing file keys, and verify file counts/content and representative existing upload URLs. Do not mount over `/home/uploads` before copying it.
3. Mount that environment's share at `/mount/uploads` on its live backend and on its backend staging slot. Set the live `UPLOAD_DIR` and GitHub `AZURE_UPLOAD_DIR` to `/mount/uploads`. Keep development and production shares separate. CD compares the two slots' account/share/type metadata (never keys) and checks the live upload directory before any staging deployment.
4. Create an empty `staging` slot for each backend/frontend, not a running clone of live code. Configure backend `STAGING_MODE=true` **before** any application starts; copy required database/JWT/provider settings privately, without printing values or committing them. The requester explicitly chose the environment's live database, not an isolated staging database.
5. Backend staging needs its own managed identity and `AcrPull` on the same environment registry; identities do not swap. Configure classic container hosting, `acrUseManagedIdentityCreds`, port 8080, persistent storage, HTTPS and the same upload share. Match the required Atlas access list to its outbound addresses. The frontend staging slot needs the same Node.js runtime and startup command as live.
6. Mark backend `STAGING_MODE` and `FRONTEND_URL`, and frontend `BACKEND_URL`, as deployment-slot settings. Live mode is `false`; staging mode is `true`. Each frontend points at its own backend slot, and each backend at its own frontend. Keep other environment secrets correct for both slots; never export them to a prompt or PR.
7. Leave both staging slots **stopped**. Verify the shared mounts, permissions, intended database, origins and baseline health, then set the GitHub environment's `AZURE_DEPLOYMENT_SLOT=staging`. A nonempty value enables the staged path for automatic and explicit manual releases to that environment. No branch policies/OIDC subjects or approval gates change.

For each enabled release:

1. Build/publish one immutable backend image and one frontend ZIP from the CI-passed SHA. Require an existing healthy matching live pair and stopped staging slots.
2. Start the staged pair with background jobs, automatic FX fetch, SMTP and Stripe disabled. Test direct backend health, frontend-proxied backend health and frontend root; require the candidate's actual SHA and staging mode. Never seed, migrate, or run mutating journeys against the live database automatically.
3. Only after staging passes, temporarily set live `STAGING_MODE=true` and verify the old live pair has entered that mode too. This pauses live background work and provider operations during promotion: Azure swap warm-up applies target sticky settings to staging, so pausing only staging would otherwise enable duplicate background work.
4. Swap backend, then frontend. Verify matching live candidate SHAs/health while integrations are paused. Stop the old apps now in staging, restore live mode to `false`, then verify live health/SHAs/mode again. Changing settings can restart the backend; **this is not zero-downtime or an atomic two-app switch**.
5. On failure, roll back each app whose successful swap is known, even if its HTTP health is unavailable. If a swap response failed ambiguously, inspect its live release header before deciding whether to reverse it; never blindly swap a second time. Stop staging and restore live mode only after recovery succeeds. Leave the workflow failed even when rollback succeeds.
6. If rollback, health verification or stopping staging fails, emit explicit recovery errors and require operator intervention. Cancellation/runner loss can interrupt cleanup; never assume rollback completed. Inspect both live SHAs, slot states and `STAGING_MODE` before the next release. Reuse the retained matching previous slots only after confirming the swap state.

Staging mode is application protection, not an egress firewall or a sandbox for untrusted code. Candidate HTTP requests can still write the selected shared database and uploads, and future/new integrations need their own staging policy. A code rollback cannot undo those writes. Keep candidates backward-compatible and coordinate any database operations separately. Important booking/payment/PDF/login journeys still need the acceptance checks above, preferably against isolated test data.

Azure reference: [App Service staging slots and swap behavior](https://learn.microsoft.com/azure/app-service/deploy-staging-slots).

## Failure and recovery

- Inspect the failed GitHub Actions step and App Service Log stream. An OIDC failure is different from the backend runtime identity failing to pull its ACR image.
- For image pulls, verify the runtime identity, `AcrPull`, `acrUseManagedIdentityCreds` and ACR ARM audience authentication. For database failures, verify Atlas network access and private application settings.
- In the direct/bootstrap path, a failed smoke check does not automatically undo a deployment. In the enabled slot path, failure triggers the coordinated recovery described above; inspect its result. Neither path is an atomic two-app release or a database rollback.
- Keep known-good image digests in ACR and successful frontend ZIPs. Restore both matching artifacts if emergency manual recovery is needed, then create a reviewed revert/release commit so the branch and the next automated deployment match the restored source.
- To retry a transient failure, rerun the failed CI deployment job in Actions. The original CI commit must still be the branch head. To deploy older source, use a new revert/release commit rather than bypassing the current-commit guard.
- Seeding and migrations remain explicit operations against a confirmed destination; deployment never runs them automatically.
