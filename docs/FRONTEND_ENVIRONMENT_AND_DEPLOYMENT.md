# Recruiter Frontend — Environment and Deployment

How the Recruiter frontend is configured for **LOCAL**, **DEV** and **PROD**, and how it is built for Cloudflare Pages.

## 1. Environment architecture

| | LOCAL | DEV | PROD |
|---|---|---|---|
| `VITE_APP_ENV` | `local` | `development` | `production` |
| Vite mode | `localdev` | `development` | `production` |
| Command | `npm run dev` | `npm run build:dev` | `npm run build:prod` |
| Frontend URL | `http://localhost:5173` | `https://recruiter-dev.copilotnora.com` | `https://recruiter.copilotnora.com` |
| Backend API | `http://127.0.0.1:3000` via the dev-server `/api` proxy (`VITE_API_BASE_URL` may be empty) | `https://api-dev.copilotnora.com` | `https://api.copilotnora.com` |
| Configuration source | `.env.localdev.local` (git-ignored) | Cloudflare Pages variables | Cloudflare Pages variables |
| Hosting | Local machine | Cloudflare Pages | Cloudflare Pages |

Rules that keep the environments apart:

- **DEV and PROD never read `.env` files.** `vite.config.ts` disables `.env*` loading for modes `development` and `production`, so only the process environment (the variables Cloudflare Pages injects into the build) is used. A stray `.env`, `.env.local` or `.env.development` on a machine cannot leak into a deployed build.
- **LOCAL** runs in mode `localdev` and loads `.env.localdev.local` (Vite also loads `.env`, `.env.local` and `.env.localdev`; do not create those).
- There are **no fallbacks** to LOCAL values. A missing deployed variable fails the build.
- The Student and Recruiter apps share one Cognito User Pool and domain per environment but use **separate app clients**. The Recruiter app client ID must be the Recruiter one.

## 2. Environment variables

All are read through `import.meta.env` in [`src/lib/env.ts`](../src/lib/env.ts) (typed in [`src/vite-env.d.ts`](../src/vite-env.d.ts)). All are bundled into the browser build, so they must be public values. **Never** put a Google OAuth client secret, AWS access key or database credential in any of them.

| Variable | Purpose | LOCAL | DEV / PROD |
|---|---|---|---|
| `VITE_APP_ENV` | Environment the build targets (`local`, `development`, `production`). Must agree with the Vite mode. | Required (`local`) | Required |
| `VITE_API_BASE_URL` | Backend API base URL, no trailing slash. | Optional (empty = same-origin `/api` proxy) | Required, exact value (see tables) |
| `VITE_COGNITO_USER_POOL_ID` | Cognito User Pool ID. | Required for Cognito sign-in | Required |
| `VITE_COGNITO_CLIENT_ID` | Cognito app client ID of the **Recruiter** app. | Required for Cognito sign-in | Required |
| `VITE_COGNITO_DOMAIN` | Cognito Hosted UI domain, no scheme (`<prefix>.auth.<region>.amazoncognito.com`). | Required for Cognito sign-in | Required |
| `VITE_COGNITO_REDIRECT_URL` | OAuth callback URL; must be registered on the app client. | Required for Cognito sign-in | Required, exact value |
| `VITE_COGNITO_SIGNOUT_URL` | Sign-out URL; must be registered on the app client. | Required for Cognito sign-in | Required, exact value |
| `VITE_TERMS_URL` | Link to the recruiter Terms and Conditions on the registration form. | Optional | Optional |
| `VITE_USE_MOCK_API` | `true` = in-memory mock mode, no real sign-in. | Optional | **Must not be `true`** (leave unset) |
| `VITE_DEV_RECRUITER_ID` | Local `X-Dev-Recruiter-Id` backend integration. Never sent by a deployed build. | Optional | **Must be unset** |

Legacy aliases still read by the code, kept for compatibility and not needed in new configuration: `VITE_COGNITO_REDIRECT_URI` (for `VITE_COGNITO_REDIRECT_URL`) and `VITE_COGNITO_LOGOUT_URI` (for `VITE_COGNITO_SIGNOUT_URL`).

`VITE_COGNITO_*` is only needed locally if you sign in with Cognito (rather than mock or dev-header mode).

### Authentication paths (existing, unchanged)

| Purpose | Path | LOCAL | DEV | PROD |
|---|---|---|---|---|
| OAuth callback | `/auth/callback` | `http://localhost:5173/auth/callback` | `https://recruiter-dev.copilotnora.com/auth/callback` | `https://recruiter.copilotnora.com/auth/callback` |
| Sign-out (DEV/PROD) | `/login` | `http://localhost:5173/` (unchanged local value) | `https://recruiter-dev.copilotnora.com/login` | `https://recruiter.copilotnora.com/login` |

Each URL must also be registered as an allowed callback / sign-out URL on that environment's Recruiter Cognito app client (done in Cognito, outside this repository).

## 3. LOCAL

1. Create `.env.localdev.local` in the repository root (git-ignored; start from [`.env.example`](../.env.example)).
2. Example (placeholders; use your existing values):

   ```env
   VITE_APP_ENV=local
   VITE_API_BASE_URL=
   VITE_USE_MOCK_API=false
   # VITE_DEV_RECRUITER_ID=<id>            # only for dev-header mode
   VITE_COGNITO_USER_POOL_ID=<local-user-pool-id>
   VITE_COGNITO_CLIENT_ID=<local-recruiter-app-client-id>
   VITE_COGNITO_DOMAIN=<local-cognito-domain>
   VITE_COGNITO_REDIRECT_URL=http://localhost:5173/auth/callback
   VITE_COGNITO_SIGNOUT_URL=http://localhost:5173/
   VITE_TERMS_URL=
   ```

3. Run `npm run dev` and open <http://localhost:5173> (not `127.0.0.1`).

If you previously used `.env.local`, move its contents into `.env.localdev.local` and delete `.env.local`; Vite loads `.env.local` in every mode.

## 4. Build commands

| Command | Purpose |
|---|---|
| `npm run dev` | LOCAL dev server (`vite --mode localdev`) |
| `npm run build:dev` | DEV build (`tsc -b && vite build --mode development`) |
| `npm run build:prod` | PROD build (`tsc -b && vite build --mode production`) |
| `npm run preview` | Serve an existing `dist/` (no validation) |
| `npm run build` | Intentionally disabled: prints a message pointing to `build:dev` / `build:prod` |
| `npm run typecheck`, `lint`, `test`, `test:watch` | Unchanged |

There is no `build:local`.

## 5. Cloudflare Pages

### Build settings

| Setting | DEV project | PROD project |
|---|---|---|
| Project name | `copilotnora-recruiter-dev` | `copilotnora-recruiter-prod` |
| Production branch | `develop` (**does not exist in this repository yet**; only `master` does) | `master` |
| Build command | `npm run build:dev` | `npm run build:prod` |
| Build output directory | `dist` | `dist` |
| Custom domain | `recruiter-dev.copilotnora.com` | `recruiter.copilotnora.com` |

Cloudflare treats a project without a top-level `404.html` as a single-page app, so deep links such as `/auth/callback` fall back to `index.html`.

Set the variables for **both** the Production and Preview environments of each project (Settings → Variables and Secrets). Preview builds run the same build command and are validated the same way; without the variables they fail on purpose.

### DEV variables (project `copilotnora-recruiter-dev`)

| Variable | Value |
|---|---|
| `VITE_APP_ENV` | `development` |
| `VITE_API_BASE_URL` | `https://api-dev.copilotnora.com` |
| `VITE_COGNITO_USER_POOL_ID` | `<dev-user-pool-id>` |
| `VITE_COGNITO_CLIENT_ID` | `<dev-recruiter-app-client-id>` |
| `VITE_COGNITO_DOMAIN` | `<dev-cognito-domain>` |
| `VITE_COGNITO_REDIRECT_URL` | `https://recruiter-dev.copilotnora.com/auth/callback` |
| `VITE_COGNITO_SIGNOUT_URL` | `https://recruiter-dev.copilotnora.com/login` |
| `VITE_TERMS_URL` | optional |

### PROD variables (project `copilotnora-recruiter-prod`)

| Variable | Value |
|---|---|
| `VITE_APP_ENV` | `production` |
| `VITE_API_BASE_URL` | `https://api.copilotnora.com` |
| `VITE_COGNITO_USER_POOL_ID` | `<prod-user-pool-id>` |
| `VITE_COGNITO_CLIENT_ID` | `<prod-recruiter-app-client-id>` |
| `VITE_COGNITO_DOMAIN` | `<prod-cognito-domain>` |
| `VITE_COGNITO_REDIRECT_URL` | `https://recruiter.copilotnora.com/auth/callback` |
| `VITE_COGNITO_SIGNOUT_URL` | `https://recruiter.copilotnora.com/login` |
| `VITE_TERMS_URL` | optional |

Do not set `VITE_USE_MOCK_API` or `VITE_DEV_RECRUITER_ID` in either project. If the build needs a specific Node version, add `NODE_VERSION` (not a `VITE_` variable, not bundled).

## 6. Validation behavior

Validation lives in [`config/validateEnv.ts`](../config/validateEnv.ts) and is called from [`vite.config.ts`](../vite.config.ts) whenever Vite starts (dev server or build), except `vite preview`. The expected environment comes from the **Vite mode**, not from `VITE_APP_ENV`. Failures abort the build with a list of problems that name variables only; values are never printed.

| Mode | Checks |
|---|---|
| `localdev` (LOCAL) | `VITE_APP_ENV` is `local`. Nothing else is required; existing local values keep working. |
| `development` (DEV) | All required variables present and non-empty. `VITE_APP_ENV=development`. `VITE_API_BASE_URL` is exactly `https://api-dev.copilotnora.com`. Callback is exactly `https://recruiter-dev.copilotnora.com/auth/callback`; sign-out is exactly `https://recruiter-dev.copilotnora.com/login`. |
| `production` (PROD) | Same, with `production`, `https://api.copilotnora.com`, and `https://recruiter.copilotnora.com` URLs. |
| DEV and PROD, additionally | No `VITE_*` value may point at localhost (`localhost`, `127.x.x.x`, `0.0.0.0`, `[::1]`) or at the other deployed environment's hosts. `VITE_USE_MOCK_API=true` and a non-empty `VITE_DEV_RECRUITER_ID` are rejected as LOCAL-only settings. |
| Any other mode | Rejected with a message listing the supported modes. |

Not validated (cannot be known from the repository): the Cognito user pool ID, client ID and domain values themselves, beyond being non-empty and not pointing at localhost or the other environment's app hosts.

## 7. Manual verification

Nothing here has been run as part of this change. Run these yourself.

### LOCAL

```bash
npm run dev
```

Expect the server on <http://localhost:5173> and your existing mock / dev-header / Cognito flow to behave as before. Negative check: remove the `VITE_APP_ENV` line from `.env.localdev.local`; `npm run dev` should fail naming `VITE_APP_ENV`. Restore it afterwards.

### DEV build (variables supplied in the shell, as Cloudflare does)

Bash / Git Bash:

```bash
export VITE_APP_ENV=development
export VITE_API_BASE_URL=https://api-dev.copilotnora.com
export VITE_COGNITO_USER_POOL_ID=<dev-user-pool-id>
export VITE_COGNITO_CLIENT_ID=<dev-recruiter-app-client-id>
export VITE_COGNITO_DOMAIN=<dev-cognito-domain>
export VITE_COGNITO_REDIRECT_URL=https://recruiter-dev.copilotnora.com/auth/callback
export VITE_COGNITO_SIGNOUT_URL=https://recruiter-dev.copilotnora.com/login
npm run build:dev
```

PowerShell:

```powershell
$env:VITE_APP_ENV = 'development'
$env:VITE_API_BASE_URL = 'https://api-dev.copilotnora.com'
$env:VITE_COGNITO_USER_POOL_ID = '<dev-user-pool-id>'
$env:VITE_COGNITO_CLIENT_ID = '<dev-recruiter-app-client-id>'
$env:VITE_COGNITO_DOMAIN = '<dev-cognito-domain>'
$env:VITE_COGNITO_REDIRECT_URL = 'https://recruiter-dev.copilotnora.com/auth/callback'
$env:VITE_COGNITO_SIGNOUT_URL = 'https://recruiter-dev.copilotnora.com/login'
npm run build:dev
```

### PROD build

Same as DEV with `VITE_APP_ENV=production`, `https://api.copilotnora.com`, the `https://recruiter.copilotnora.com/...` URLs and the PROD Cognito values, then `npm run build:prod`.

Clear the variables afterwards (`unset VITE_APP_ENV ...` or `Remove-Item Env:VITE_*`) so they do not affect later commands.

### Expected failures (each should fail before bundling)

| Try | Expected |
|---|---|
| `npm run build` | Message pointing to `build:dev` / `build:prod`, exit code 1 |
| `npm run build:dev` with no variables set | One error per missing variable |
| DEV variables, `npm run build:prod` | `VITE_APP_ENV`, API URL, callback and sign-out errors |
| `VITE_API_BASE_URL=http://127.0.0.1:3000` in a DEV build | API URL not exact + localhost error |
| `VITE_API_BASE_URL=https://api.copilotnora.com` in a DEV build | API URL not exact + PROD environment error |
| `VITE_USE_MOCK_API=true` in a DEV/PROD build | LOCAL-only setting error |

After a successful DEV or PROD build, `npm run preview` serves `dist/`. To confirm the right values were baked in, open the preview in a browser and check that sign-in redirects through the expected Cognito domain and callback URL.

## 8. Common errors

| Message | Cause and fix |
|---|---|
| `VITE_X is missing or empty` | The variable is not set in Cloudflare Pages for this environment (Production **and** Preview). Add it and retry the deployment. |
| `VITE_APP_ENV must be 'development' for --mode development` | Wrong value in Cloudflare, or the DEV project is running `build:prod` (or the reverse). Check the project's build command. |
| `VITE_API_BASE_URL must be exactly …` | Wrong host, a trailing slash, or the other environment's API. Use the exact value from section 5. |
| `… points at localhost` | A local value was copied into Cloudflare. Replace it. |
| `… points at the PROD/DEV environment` | A value from the other environment was pasted in. |
| `VITE_USE_MOCK_API` / `VITE_DEV_RECRUITER_ID` is a LOCAL-only setting | Remove the variable from Cloudflare. |
| `Unsupported Vite mode` | Vite was run directly with an unknown `--mode`. Use the npm scripts. |
| `VITE_APP_ENV must be 'local'` | Add `VITE_APP_ENV=local` to `.env.localdev.local`. |
| Local run ignores `.env.localdev.local` | Start with `npm run dev` (mode `localdev`), not plain `vite`. |
| Logout lands on the Cognito `/login` page instead of the app | The sign-out URL (`.../login`) is not in the app client's Allowed sign-out URLs, or differs in any character. |
| Google redirect fails with `redirect_mismatch` | The callback or sign-out URL is not registered on that environment's Recruiter Cognito app client. |
