---
description: Run/build environment context — managing .env files, EAS env, AWS Secrets, and per-environment config
---

Reference command for **environment configuration** — anything that controls *what values your code reads* at run-time or build-time. The bulk of this lives in `.env`-style files, but it also covers EAS environment variables, AWS Secrets Manager, CDK config, and CORS allow-lists.

## What This Command Is

`/gmf-env` is a **configuration-management command** focused on the values flowing into the application from outside the source tree. Use it when the question is *"what value does this read in env X, where is that value defined, and how do I change it safely?"*

## When to Use

- **A var is "missing" or "wrong" in some environment** — local dev, EAS preview, deployed EC2, etc.
- **Adding a new env var** — needs to be wired in every layer (server, client, webApp, CI, EAS, EC2)
- **Rotating a secret** — API key, DB password, third-party token
- **Promoting config** from staging → production (or vice versa, e.g. point local at staging API)
- **Auditing** — "what does production *actually* see for `EXPO_PUBLIC_*` right now?"
- **Build-time vs run-time confusion** — figuring out why a redeploy didn't pick up an env change

## When to Use a More Specific Command

- **Actually deploying** code that consumes the env → `/gmf-deploy`
- **Inside the staging server** investigating runtime values → `/gmf-staging`
- **Debugging an auth/CORS/CSRF failure** caused by a config issue → `/gmf-cyber-sec`
- **Database connection details specifically** → `/gmf-staging` or `/gmf-database`

## Configuration Surface (Where Values Live)

### 1. Local `.env*` files (gitignored)

| File | Purpose | Notable Keys |
|---|---|---|
| `server/laxAPI-05/.env` | Local server runtime | `DB_*`, `APP_API_KEY`, `CORS_EXTRA_ORIGINS`, `CORS_EXTRA_ORIGIN_PATTERNS` |
| `server/laxAPI-05/.env.aws` | API-key override pulled by `sync-app-api-key-from-secrets.sh` (loaded *after* `.env`) | `APP_API_KEY` |
| `client/laxFan/.env.local` | Mobile dev runtime | `EXPO_PUBLIC_APP_VARIANT`, `EXPO_PUBLIC_LAXFAN_API_URL`, `EXPO_PUBLIC_APP_API_KEY`, native id overrides (`APP_NAME`, `BUNDLE_IDENTIFIER`, …) |
| `webApps/stat-line-manager/.env.local` | WebApp dev/build runtime | `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_APP_API_KEY`, `EXPO_PUBLIC_ADMIN_PASSWORD_HASH` |

Conventions:
- `EXPO_PUBLIC_*` — bundled into the JS at build time and **visible to the user**. Never put real secrets here unless they're already public-by-design (like a low-privilege key).
- Anything else — server-only, never shipped to clients.
- All `.env*` files are gitignored (verify in each subproject's `.gitignore`).

### 2. EAS environment variables (cloud)

`eas env:list --environment=preview` (or `production`, `development`).

These get baked into the built artifact at `eas build` / `eas deploy` time. To see what shipped, decode the bundle URL or check `eas env:list`. Per-profile overrides live in `eas.json` `env:` blocks.

### 3. AWS Secrets Manager

| Secret pattern | Stored value | Consumer |
|---|---|---|
| `laxfan/<env>/app-api-key` (planned/CDK-managed) | `APP_API_KEY` | Server runtime, client builds |
| `laxfan/<env>/db-credentials` | DB user/password JSON | Server, ops |

Pull via `server/laxAPI-05/scripts/sync-app-api-key-from-secrets.sh` → writes to `.env.aws`.

### 4. EC2 instances (`/opt/<app>/server/.env`)

Written by CDK user-data **on first boot only**. Updating user-data via `cdk deploy` does NOT re-run user-data on the existing box — CFN typically does an in-place metadata update without replacing the EC2. The new user-data only runs if/when the instance is replaced for an unrelated reason. So:

- For **new env vars to take effect immediately**: SSH in, hot-patch `.env`, restart unit (see "Idempotent `.env` hot-patch" below).
- For **fresh deployments**: trust the user-data — it'll write everything correctly.
- **Drift trap**: a hand-patched live `.env` can diverge from what user-data would write. After every CDK user-data change, verify the *running process* matches expectations — see "Verify what the running EC2 is actually using" below.

Subsequent ad-hoc edits are SSH-in-and-vim, then `sudo systemctl restart <unit>`. There are **two** EC2 layers in this codebase:

| Service | Path | Unit |
|---|---|---|
| Main API (`laxAPI-05`) | `/opt/laxfan/server/.env` | `laxapi.service` |
| Scraper (`laxScraper-01`) | `/opt/laxscraper/server/.env` | `laxscraper.service` |

Run-time `dotenv` order on the API server:
1. `.env` (default)
2. `.env.aws` (override) — see `server/laxAPI-05/src/app.mts`

Scraper currently uses a single `.env`. Both services pick up DB / secret values via user-data fetching from Secrets Manager at boot — never embed credentials in `.env.example` or commit them.

### 5. CDK / `infra/`

`infra/lib/config/environments.ts` — per-environment knobs (instance size, AZ count, SSH key name, domain). Not values *for* the app, but values *about* how the app is hosted.

### 6. CORS allow-list (server-side)

| Var | Format | Use |
|---|---|---|
| `CORS_EXTRA_ORIGINS` | comma-sep exact origins | Stable URLs (custom domains) |
| `CORS_EXTRA_ORIGIN_PATTERNS` | comma-sep regex patterns | EAS rotating URLs (`*.expo.app`) |

Defined in `server/laxAPI-05/src/app.mts`. CORS function checks both lists; pattern is an unanchored regex compiled with `new RegExp(...)`.

## Common Variable Matrix

### API server + clients

| Var | Local | Staging | Production | Where to set |
|---|---|---|---|---|
| `EXPO_PUBLIC_API_URL` (webApp) | `http://localhost:4000/graphql` | `https://staging-api.laxfanapp.com/graphql` | `https://api.laxfanapp.com/graphql` | `.env.local` + EAS env per environment |
| `EXPO_PUBLIC_LAXFAN_API_URL` (mobile) | `http://localhost:4000/graphql` | `https://staging-api.laxfanapp.com/graphql` | `https://api.laxfanapp.com/graphql` | `eas.json` per profile |
| `EXPO_PUBLIC_SCRAPER_URL` (webApp) | `http://localhost:4001/graphql` | `https://scraper-staging.laxfanapp.com/graphql` | (same pattern) | `.env.local` + `eas.json` `env:` block |
| `EXPO_PUBLIC_APP_API_KEY` | matches local API `APP_API_KEY` | matches staging API `APP_API_KEY_WEBAPP` | matches prod | EAS env + `.env.local` |
| `EXPO_PUBLIC_APP_VARIANT` (mobile) | `development` | `preview` | `production` | `eas.json` per profile (drives Cognito IDs) |
| `APP_API_KEY` (server, legacy/single-key) | dev value | rotated value | rotated value | EC2 `.env`, optional `.env.aws` from Secrets Manager |
| `APP_API_KEY_MOBILE` / `APP_API_KEY_WEBAPP` (server, split keys) | unset (falls back to `APP_API_KEY`) | distinct values | distinct values | EC2 `.env` written from two Secrets Manager entries |
| `DB_HOST` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` | `127.0.0.1`/`postgres`/…/`lax05` | RDS host/`laxadmin`/…/`laxdb_staging` | RDS prod | EC2 `.env` (set by CDK user-data from Secrets Manager) |
| `DB_SSL` | unset (defaults true; falsy disables) | `true` | `true` | EC2 `.env` |
| `CORS_EXTRA_ORIGINS` | unset | comma-sep exact origins | comma-sep exact origins | API EC2 + Scraper EC2 `.env` |
| `CORS_EXTRA_ORIGIN_PATTERNS` | unset | `^https://statlinemanagerwebapp(--[a-z0-9]+)?\.expo\.app$` | similar with prod app slugs | API EC2 + Scraper EC2 `.env` |
| `EXPO_PUBLIC_TERMINAL_URL` | unset → `ws://localhost:3100` | n/a (no remote terminal) | n/a | `.env.local` only |

### Scraper EC2 specifics

| Var | Value | Notes |
|---|---|---|
| `PORT` | `4001` | Distinct from API's 4000 to avoid conflicts on shared infra |
| `SCRAPED_DATA_BUCKET` | `laxfan-scraped-data-<env>` | S3 bucket the scraper writes raw JSON to |
| `AWS_REGION` | `us-east-1` | For S3 + Secrets Manager SDK clients |
| `SCRAPERS_DIR` | `/opt/laxscraper/scripts` | Where rsynced scrape scripts live; **must match the script paths in the rsynced `package.json`**. Renaming this without updating `package.json` causes `ERR_MODULE_NOT_FOUND`. |
| `WORK_DIR` | `/opt/laxscraper/work` | Per-run temp dir the spawn runner writes JSON into before S3 upload |
| `DB_HOST` / `DB_PORT` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` / `DB_SSL` | from staging Secrets Manager | Required because scrape scripts reuse `db-helpers.ts` for team/player ID lookups |
| `APP_API_KEY` | scraper-specific key | Independent of the API's key; used by both server-to-server (API → scraper) and client-to-scraper (webApp → scraper) calls |
| `CORS_EXTRA_ORIGINS` / `CORS_EXTRA_ORIGIN_PATTERNS` | same patterns as API | Scraper has its own CORS config because it's a separate Apollo server |

## Standard Operations

### Switch the local mobile / webApp dev target between local / staging / production

For the *local-development* question of "which server should my simulator
or `expo start --web` build talk to right now?", use
`scripts/switch-env.js`. It rewrites only the URL/variant keys in each
app's `.env.local` and preserves everything else (Cognito IDs, bundle
identifiers, EAS-injected API keys, etc.). Mobile and webApp targets are
independent.

```bash
# Status — see where each app currently points
node scripts/switch-env.js --status

# Common cases
node scripts/switch-env.js --all=staging                       # both apps → staging
node scripts/switch-env.js --mobile=local --webapp=staging     # mixed targets
node scripts/switch-env.js --mobile=production --with-eas-pull # also refresh API keys / Cognito from EAS
node scripts/switch-env.js --all=local --dry-run               # preview without writing
```

Convenience npm scripts in each app:
- `client/laxFan` → `npm run env:status | env:local | env:staging | env:production | env:switch`
- `webApps/stat-line-manager` → same names, applies to webApp target.

For `local`, the script also injects `APP_API_KEY` from
`server/laxAPI-05/.env.aws` (preferred) or `.env` into
`EXPO_PUBLIC_APP_API_KEY` so the local server's auth gate matches.

This is complementary to the existing `npm run ios:dev|staging|prod`
scripts in `client/laxFan` — those bake an Amplify env checkout +
`eas env:pull` + simulator boot into one command. Use `switch-env.js`
when you want a finer-grained repoint without re-launching, or when
you want different targets for mobile vs webApp.

Full table of which keys it rewrites lives in
`resources/docs/UNIFIED_ENV_CONFIG.md` (section: "Switching local dev
targets per app").

### Inspect what a deployed bundle is using

```bash
# Web app — what URL did the bundle bake in?
curl -sL https://statlinemanagerwebapp--<id>.expo.app | grep -oE 'https://[a-z0-9.-]*api[a-z0-9.-]*\.com[^"]*' | sort -u
```

### Rotate the staging APP_API_KEY

1. Generate / retrieve from AWS Secrets Manager
2. Update `server/laxAPI-05/.env` (or run `npm run sync:api-key:aws` to write `.env.aws`)
3. `sudo systemctl restart laxapi.service`
4. Update `EXPO_PUBLIC_APP_API_KEY` in EAS `preview` env: `eas env:create --environment=preview --name=EXPO_PUBLIC_APP_API_KEY --value=...`
5. Update local `webApps/stat-line-manager/.env.local` and `client/laxFan/.env.local`
6. Re-deploy webApp / re-build mobile so the new key is bundled

### Add a new env var

For each consumer:
- **Server**: declare expectation in `src/app.mts` or where consumed; add to `.env.example` if one exists
- **Mobile/Web client**: add to `eas.json` per-profile `env`; add to `.env.local` for dev; reference via `process.env.EXPO_PUBLIC_*`
- **EC2**: edit `/opt/laxfan/server/.env` (and ideally also CDK user-data so a fresh box bootstraps with it)
- **Document it** in this matrix and in `AWS_API_KEY_EXPO_SETUP.md` if it's user-facing setup

### Force the webApp to pick up a changed env var

EAS web is *aggressive* about caching the bundle. Always:

```bash
cd webApps/stat-line-manager
rm -rf dist node_modules/.cache .expo
npx expo export --platform web --clear
npm run deploy:staging      # or :production
```

### Verify what the running EC2 is actually using

The most-reliable check is `/proc/<PID>/environ` — it shows what the *running process* sees, not what's in `.env`:

```bash
ssh -i ~/.ssh/lax-ec2-01.pem ec2-user@<host> '
  PID=$(sudo systemctl show -p MainPID --value laxapi.service)
  echo "MainPID: $PID"
  sudo tr "\0" "\n" < /proc/$PID/environ \
    | grep -E "^(APP_API_KEY|NODE_ENV|DB_HOST|SCRAPED_DATA_BUCKET|CORS_)" \
    | awk -F= "{ printf \"%-25s = %s\n\", \$1, (\$1 ~ /KEY|PASS|SECRET/ ? substr(\$2,1,8) \"...\" : \$2) }"
'
```

For just-the-file content (which can drift from the running process if you forgot to restart):

```bash
ssh -i ~/.ssh/lax-ec2-01.pem ec2-user@<host> 'sudo cat /opt/laxfan/server/.env | grep -v PASSWORD'
```

If the two disagree, the unit needs a restart: `sudo systemctl restart laxapi.service`.

### Idempotent `.env` hot-patch (when CDK does an in-place EC2 update)

When `cdk deploy` updates user-data but doesn't replace the EC2, the live `.env` is stale until you patch it. Use this pattern from a one-shot SSH session:

```bash
# 1. Fetch the new value(s) from Secrets Manager
NEW_VAL=$(aws secretsmanager get-secret-value \
  --secret-id <secret-id> \
  --region us-east-1 --query SecretString --output text \
  | jq -r .<field>)

# 2. Idempotent: delete-if-present, then append (works on rerun)
sudo sed -i '/^MY_VAR=/d' /opt/<app>/server/.env
echo "MY_VAR=$NEW_VAL" | sudo tee -a /opt/<app>/server/.env >/dev/null

# 3. Restart the unit
sudo systemctl restart <unit>.service
sleep 3
sudo systemctl is-active <unit>.service     # → expect "active"

# 4. Verify the running PROCESS environ has the new var (NOT just .env)
PID=$(sudo systemctl show -p MainPID --value <unit>.service)
sudo tr '\0' '\n' < /proc/$PID/environ | grep "^MY_VAR="
```

This pattern is replay-safe and never doubles a line.

## Common Issues

| Symptom | Likely Cause | Fix |
|---|---|---|
| Web app calling `localhost:4000` after deploy | `EXPO_PUBLIC_API_URL` not in `.env.local` AND not set in EAS env | Add to both; clear caches; re-export |
| 401 / "Invalid API key" on staging | Mismatch between client `EXPO_PUBLIC_APP_API_KEY` and server `APP_API_KEY` | Resync via `sync-app-api-key-from-secrets.sh`; rebuild client |
| Server starts but `dialect needs to be explicitly supplied` | EC2 `.env` has `DB_*` but Sequelize config reads `DB_*_STAGING` only | `src/models/index.ts` should fall back; if not, mirror keys in `.env` |
| Scraper logs `Database environment variables not set for local` | Scraper EC2 has no DB env (often the case if scraper was bootstrapped before DB-injection was added to `userData`) | Ensure CDK `LaxScraperServer` receives `dbSecret` prop and writes `DB_*` to `.env`; redeploy or hand-patch `/opt/laxscraper/server/.env` and restart |
| Scraper can't reach RDS even with creds set | RDS SG has no ingress for the scraper EC2's IP | Allocate `ec2.CfnEIP` for scraper, add `ec2.CfnSecurityGroupIngress` from `${eip.ref}/32` on port 5432 to RDS SG |
| Subscriptions silently fail in staging only | WebSocket missing `x-api-key` in `connectionParams` | Add to `wsLink` `connectionParams` (NOT just headers — WS context callback is a separate transport) |
| New EAS deploy URL blocked by CORS | Using exact-match `CORS_EXTRA_ORIGINS` instead of regex | Move to `CORS_EXTRA_ORIGIN_PATTERNS`, restart **both** API and scraper services |
| `process.env.EXPO_PUBLIC_*` is `undefined` in client code | Variable doesn't start with `EXPO_PUBLIC_`; or set after build started | Rename with `EXPO_PUBLIC_` prefix; rebuild |
| Local server reads stale `APP_API_KEY` | `.env.aws` exists with old value (overrides `.env`) | Re-run `sync:api-key:aws` or delete `.env.aws` |
| EAS env var "set" but not in bundle | Set in wrong environment (`development` vs `preview`) | `eas env:list --environment=preview` to verify |
| Webapp calls scraper but gets connection refused | `EXPO_PUBLIC_SCRAPER_URL` not in EAS env for the active profile | Add it to `eas.json` `env:` block AND/OR `eas env:create --environment=preview --name=EXPO_PUBLIC_SCRAPER_URL` |
| `.env` has the new value but server still rejects it | Forgot to restart the unit; running process env unchanged | `sudo systemctl restart <unit>` then verify via `/proc/<PID>/environ` |
| `cdk deploy` succeeded with userData change, but no behavior change in the app | CFN did an in-place metadata update, not an instance replacement; userData runs only on fresh boot | Either hot-patch `.env` + restart now, or trigger an EC2 replacement (e.g. via instance-type change) — userData runs on new boot |
| Can't find a CDK-created secret by exact name | Auto-generated names get random suffixes like `-ro5yV6` | `aws secretsmanager list-secrets --query "SecretList[?contains(Name, 'api-key-mobile')].[Name,ARN]"` |
| `jq -r .apiKey` on a fetched secret returns the literal string `null` | Secret was created without a `secretStringTemplate` (it's a plain string, not a JSON object) | Use `jq -r .` or just consume the raw value. To make `jq -r .apiKey` work, recreate the secret with `secretStringTemplate: '{"apiKey":""}'` + `generateStringKey: 'apiKey'` |

## Decision Helper

> *"Where do I put this value?"*

- Is it a **secret**? → AWS Secrets Manager (one entry per logical secret; create separate entries for split keys like mobile vs webapp), then injected into the EC2 `.env` by user-data at boot. Never `EXPO_PUBLIC_*`.
- Is it **build-time, client-facing, non-secret**? → EAS env (cloud-of-record) + `.env.local` (dev convenience), prefixed `EXPO_PUBLIC_`.
- Is it **per-environment infra config** (instance type, region, SSH key)? → CDK `infra/lib/config/environments.ts`.
- Is it **server runtime** (DB creds, API key, CORS list)? → EC2 `.env` (set by CDK user-data; manual edits possible). Each EC2 service has its own `.env` — don't try to share.
- Is it **per-build-profile** (mobile)? → `client/laxFan/eas.json` `env:` block.
- Is it **needed by both API and scraper EC2s**? → Set it in **both** services' `.env` (and both `userData` blocks). Drift between the two is a frequent source of surprise — search both when auditing.

## Secrets Manager → EC2 `.env` pattern (CDK userData)

When adding a new secret-backed env var, follow this template:

```ts
// 1. Add a secret to CDK (or reference an existing one)
const apiKey = new secretsmanager.Secret(this, "ApiKey", {
  generateSecretString: { excludePunctuation: true, passwordLength: 40 },
});

// 2. Pass the secret to the server construct
new LaxServer(this, "Server", { apiKeySecret: apiKey, /* ... */ });

// 3. In the server construct's userData, fetch + write to .env
const userData = ec2.UserData.forLinux();
userData.addCommands(
  `APP_API_KEY=$(aws secretsmanager get-secret-value --secret-id "${props.apiKeySecret.secretArn}" --region ${region} --query SecretString --output text)`,
  `cat > /opt/laxfan/server/.env <<ENVFILE`,
  `APP_API_KEY=$APP_API_KEY`,
  `# … other vars …`,
  `ENVFILE`,
);

// 4. Grant the EC2 IAM role read access
props.apiKeySecret.grantRead(server.role);
```

For structured secrets (e.g. RDS credential JSON), use `jq -r .field` to pull individual values:

```bash
DB_SECRET=$(aws secretsmanager get-secret-value --secret-id "$ARN" --query SecretString --output text)
DB_HOST=$(echo $DB_SECRET | jq -r .host)
DB_USER=$(echo $DB_SECRET | jq -r .username)
DB_PASS=$(echo $DB_SECRET | jq -r .password)
```

## Relevant Documentation

- `webApps/stat-line-manager/AWS_API_KEY_EXPO_SETUP.md` — full env-var walkthrough across web app + EAS + AWS
- `webApps/stat-line-manager/EAS_HOSTING.md` — EAS Hosting env var details
- `server/laxAPI-05/README.md` — server `.env` keys, dotenv loading order
- `server/laxAPI-05/src/app.mts` — `dotenv.config(...)` call sites + CORS allow-list construction
- `server/laxAPI-05/scripts/sync-app-api-key-from-secrets.sh` — Secrets Manager → `.env.aws` sync
- `client/laxFan/eas.json` — per-profile env injection for mobile
- `infra/lib/config/environments.ts` — per-env CDK config

## Workflow

1. User describes the env-related question (missing var, mismatched value, rotation, audit, etc.)
2. Agent identifies the affected layer(s) and where the canonical value lives
3. Agent proposes / makes the change in *every* layer that needs it (no orphaned values)
4. Agent prescribes the rebuild/redeploy step(s) needed for the change to take effect
5. Agent provides a verification command (curl, `eas env:list`, `systemctl show -p Environment`)
