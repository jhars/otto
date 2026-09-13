---
description: Deploy the application to remote environments — staging (preview), production, and sometimes dev
---

Reference command for **deploying the application to a remote environment** — staging (a.k.a. preview), production, and occasionally dev. Use when the work is about getting code, data, or config from your laptop onto the actual hosted infrastructure (EC2, RDS, EAS Hosting, ALB) so the deployed apps see the change.

## What This Command Is

`/gmf-deploy` is a **deployment-execution command** that orients the agent to the operational pipeline: build → upload → migrate → restart → verify. It assumes the *what to build* is settled and focuses on getting that build live, working, and verified on a target environment.

## When to Use

- **Push server code** to staging/production EC2 (`npm run deploy:staging:cdk`, `npm run deploy:prod:cdk`, `scripts/deploy-server.sh --env staging|prod`)
- **Deploy webApp** to EAS Hosting (`eas deploy --environment=preview` / `--prod`)
- **Sync staging data** end-to-end (scrape locally → push JSON to API → copy DB rows)
- **Cut a new mobile build** for TestFlight / Play Internal / production submission
- **Diagnose a deploy that "looked successful but isn't working"** (502s, stale assets, env drift)
- **Rotate / promote** between environments (e.g. promote staging build to production)

## When to Use a More Specific Command

- **Native build crashes** (Xcode/Gradle errors before EAS submit) → `/gmf-ios` or `/gmf-android`
- **Inspecting / changing what a deploy reads** (env vars, secrets, build-time config) → `/gmf-env`
- **Working *inside* the staging server** (SSH'd in, debugging logs, RDS access) → `/gmf-staging`
- **Adding/auditing security across deploys** (CORS, API keys, CSRF) → `/gmf-cyber-sec`
- **App store submission UX details** (review checklist, screenshots, metadata) → `/gmf-devOps`

## Environments

| Env | Purpose | Server | Web | Mobile | DB |
|---|---|---|---|---|---|
| **dev** | Local + occasional shared dev box | `npm run dev` (server/laxAPI-05), local Postgres | `npm run dev` (webApps/stat-line-manager) | Expo Go / dev client | local `lax05` |
| **staging** (preview) | Pre-prod verification, internal users | EC2 via CDK stack `Lax-staging`, ALB → `https://staging-api.laxfanapp.com` | EAS Hosting `--environment=preview` | EAS `preview` channel | RDS `laxdb_staging` |
| **production** | Live customer traffic | EC2 (CDK `Lax-prod`) → `https://api.laxfanapp.com` | EAS Hosting `--prod` | EAS `production` channel | RDS prod |

## Key Scripts & Commands

### Server (laxAPI-05) → EC2

```bash
# Build TypeScript, scp to EC2, npm install --omit=dev, run migrations, restart laxapi.service
cd server/laxAPI-05
npm run deploy:staging:cdk          # → CDK staging instance (auto-resolves DNS via CFN tags)
npm run deploy:staging:legacy       # → legacy Ubuntu staging instance
```

Underlying script: `scripts/deploy-server.sh` (supports `--env staging|prod` and `--target cdk|legacy`).

### Server → restore schema + selected row data on staging RDS

```bash
# Schema-only (default), or schema + curated player/TLL data, or schema + all data
cd server/laxAPI-05
SRC_PASSWORD=postgres bash scripts/copy-schema-to-staging.sh                       # schema only
SRC_PASSWORD=postgres bash scripts/copy-schema-to-staging.sh --player-data         # + row data for 7 reference tables
SRC_PASSWORD=postgres bash scripts/copy-schema-to-staging.sh --reset --player-data # destructive: DROP+CREATE then push
```

Curated `--player-data` whitelist: `FantasyStatLines, Players, StatLines, Statistics, TllGameScores, TllGames, TllTeams`. Skips user-generated tables (Users, Teams, Leagues, Drafts, *Notifications, etc.). Uses `session_replication_role='replica'` to bypass FK checks on RDS during the data load.

### WebApp (stat-line-manager) → EAS Hosting

```bash
# Always clear caches before re-export when env vars change — Metro is aggressive
cd webApps/stat-line-manager
rm -rf dist node_modules/.cache .expo
npx expo export --platform web --clear

npm run deploy:staging              # → EAS preview environment
npm run deploy:production           # → EAS production
```

EAS deployments mint a new URL each time (`https://statlinemanagerwebapp--<id>.expo.app`). Server CORS is wildcarded via `CORS_EXTRA_ORIGIN_PATTERNS` so fresh deploy URLs don't need re-allowlisting.

### Mobile (laxFan) → EAS Build / Submit

```bash
cd client/laxFan
eas build --platform ios --profile preview
eas build --platform android --profile production --auto-submit
```

EAS profiles in `client/laxFan/eas.json` set per-env env vars (`EXPO_PUBLIC_LAXFAN_API_URL`, `EXPO_PUBLIC_APP_VARIANT`).

### End-to-end staging data refresh (scrape → sync → copy DB)

```bash
# Scrape locally, push JSON files to staging via GraphQL, optionally also push DB rows
bash scripts/deploy-staging-data.sh                          # NLL: scrape + sync
bash scripts/deploy-staging-data.sh --league=all             # both leagues
bash scripts/deploy-staging-data.sh --league=NLL --week=14   # specific week
bash scripts/deploy-staging-data.sh --copy-db                # also push DB rows (non-destructive)
bash scripts/deploy-staging-data.sh --copy-db --reset-staging-db  # destructive: DROP+CREATE first
bash scripts/deploy-staging-data.sh --no-scrape              # use already-scraped JSONs
bash scripts/deploy-staging-data.sh --no-sync                # local-only refresh
```

Underlying script: `scripts/deploy-staging-data.sh`. Three phases:

1. **Scrape** — runs the npm pipeline scripts in `webApps/stat-line-manager/`; writes JSON to `src/data/` and seeds local `lax05`.
2. **Sync** — POSTs each scraped file to `bulkSaveScrapedData` GraphQL mutation; the server writes them to `/opt/laxfan/server/src/graphql/StatLineManagerApp/scraped-data/` (read by Pipeline Runner UI to flip "File: <N> records" green).
3. **Copy DB** (optional) — invokes `server/laxAPI-05/scripts/copy-schema-to-staging.sh --player-data` so staging RDS row counts mirror local.

## Pre-Deploy Checklist

- [ ] Code changes committed (or you accept that the deploy includes uncommitted local diff)
- [ ] Target environment confirmed (`--target cdk` vs `legacy`, `--environment preview` vs `--prod`)
- [ ] Required env vars present on the target (use `/gmf-env` to verify)
- [ ] Server deployed *before* a client that depends on new API fields
- [ ] Migrations idempotent (or DB pre-stamped with `bootstrap-rds-from-dump.sh`)
- [ ] CORS allows your deploy URL (regex pattern in `CORS_EXTRA_ORIGIN_PATTERNS` covers EAS rotations)
- [ ] Smoke test plan ready (health endpoint + one GraphQL query that exercises new code path)

### Scraper service (laxScraper-01) → dedicated EC2

The scraper is a **decoupled Apollo server** running on its own EC2 (`Lax-scraper-staging`) so Puppeteer/Chromium memory and CPU pressure can't take down the API.

```bash
bash scripts/deploy-scraper.sh --env staging
# or for prod:
bash scripts/deploy-scraper.sh --env prod
```

What the script does:

1. Resolves the scraper EC2's public DNS via the CloudFormation tags on the CDK stack.
2. `rsync`s `server/laxScraper-01/` → `/opt/laxscraper/server/`.
3. `rsync`s `webApps/stat-line-manager/scripts/` → `/opt/laxscraper/scripts/` (note: directory name MUST match what the rsynced `package.json` references — see "Path matching" below).
4. Pushes `webApps/stat-line-manager/package.json` → `/opt/laxscraper/` so `npm run scrape:*` resolves.
5. `ssh ec2-user@... 'cd /opt/laxscraper && npm ci && npx puppeteer browsers install chrome && sudo systemctl restart laxscraper.service'`.

Raw scraped JSON is uploaded to `s3://laxfan-scraped-data-<env>/`. The API server fetches them via `ingestScrapedDataFromS3` mutation when the Pipeline Runner's "ingest" step is clicked.

## Common Issues

| Symptom | Likely Cause | Fix |
|---|---|---|
| `502` from ALB after deploy | `laxapi.service` / `laxscraper.service` crashing on startup | `ssh ... 'sudo journalctl -u <unit> -n 80'` — usually env var or DB connection |
| `Cannot find module '/opt/laxfan/server/build/app.mjs'` | scp nested into `build/build/` | Fixed in `deploy-server.sh`; if it recurs, `rm -rf` remote `build/` and re-deploy |
| `ERR_MODULE_NOT_FOUND: Cannot find module '/opt/laxscraper/scripts/foo.ts' imported from /opt/laxscraper/` | Deploy script rsynced scripts to `/opt/laxscraper/scrapers/` but `package.json` references `scripts/foo.ts` | **Match the on-EC2 directory name to the local `package.json` script paths.** Rsync to `/opt/laxscraper/scripts/` and set `SCRAPERS_DIR=/opt/laxscraper/scripts` in `.env`. See "Path matching" below. |
| `Database environment variables not set for local` (scraper) | Scraper EC2 has no DB env; scripts using `db-helpers.ts` fail | Inject `DB_*` vars into scraper EC2 `.env` from Secrets Manager. Allow ingress from scraper EIP on RDS SG. See "Cross-VPC DB access" below. |
| `Permission denied (publickey)` on SSH | Default SSH agent has wrong key | Always use `ssh -i ~/.ssh/<key>.pem ec2-user@<host>` |
| `Dialect needs to be explicitly supplied` | Runtime env reads `DB_*_STAGING` only; CDK box has unsuffixed `DB_*` | `src/models/index.ts` falls back to unsuffixed; ensure rebuilt + redeployed |
| `unrecognized configuration parameter "transaction_timeout"` | Local pg_dump (PG 17+) → RDS (PG 15) | `copy-schema-to-staging.sh` strips this line; rerun |
| EAS deploy serves old bundle (env var change ignored) | Metro cached the bundle | `rm -rf dist node_modules/.cache .expo && expo export --clear` |
| CORS rejection from new EAS URL | `CORS_EXTRA_ORIGINS` is exact-match list | Use `CORS_EXTRA_ORIGIN_PATTERNS` (regex) on the server |
| `getPipelineDataStatus` shows `0` for files post-deploy | Scraped JSONs never synced to server | Run `bash scripts/deploy-staging-data.sh --no-scrape` to push existing files, or trigger `ingestScrapedDataFromS3` mutation if S3-backed |
| `dnf install -y chromium` fails on AL2023 | No `chromium` package in default AL2023 repos | Install only the **shared libs** Chromium needs in `userData`, then run `npx puppeteer browsers install chrome` to fetch the bundled binary. See "Decoupled Auxiliary Services" below. |
| ALB returns `503 Service Unavailable` immediately after `cdk deploy` | Target group health check path returns 404 (Apollo `/` is unhandled) | Add a tiny `app.get('/healthz', (_, res) => res.json({ ok: true }))` route and configure the target group's `healthCheck.path = '/healthz'`. |
| `cdk synth` reports `Adding this dependency would create a cyclic reference` | Stack A's resource references Stack B's via `addIngressRule()` after Stack B already references something Stack A owns | Replace `sg.addIngressRule(...)` with `new ec2.CfnSecurityGroupIngress({...})` directly in the consuming stack — explicit ownership breaks the cycle. See "CDK cross-stack ingress" below. |

## Workflow

1. Confirm environment + scope (which layer, which env, what's the success criterion?)
2. Verify env vars / secrets are correct for the target (defer to `/gmf-env` if drift suspected)
3. Run the deploy command(s) above
4. Tail journal / check health endpoint / hit a real query through the public URL
5. If anything's red, follow the "Common Issues" table or escalate to `/gmf-debug-server` / `/gmf-debug-webApp`

## Decoupled Auxiliary Services (Scraper / Worker EC2s)

Use this pattern any time you need to run a heavy/risky workload (Puppeteer/Chromium, headless browsers, large CPU/RAM jobs, ML inference) without coupling to the main API.

**Architecture:**

```
client ──► API EC2 ─┐
   │                │
   └─►              ├─► S3 (raw data, versioned, SSE-S3)
                    │
       Scraper EC2 ─┘  (runs Chromium, uploads JSON to S3)
```

Communication options:
- **Client ↔ Scraper:** GraphQL (mirrored Apollo server) — Apollo client `split` link routes by operation name or `@scraper` directive.
- **API ↔ Scraper:** Server-to-server GraphQL request via signed API key for jobs the API initiates.
- **Scraper → API:** S3 is the canonical raw-data exchange; API mutation `ingestScrapedDataFromS3` pulls when needed.

**Deploy script anatomy** (`scripts/deploy-scraper.sh`):

1. **Capture absolute paths first** — `LOCAL_SLM_DIR="$(cd "$(dirname "$0")/.." && pwd)/webApps/stat-line-manager"` BEFORE any `cd`. Subsequent `dirname "$0"` calls break once cwd changes.
2. Resolve EC2 host via CloudFormation outputs: `aws cloudformation describe-stacks --stack-name Lax-scraper-staging --query "Stacks[0].Outputs[?OutputKey=='ScraperEc2PublicDns'].OutputValue" -o text`.
3. `rsync` source code to remote.
4. `ssh` and run `npm ci`, `npx puppeteer browsers install chrome`, `sudo systemctl restart <unit>`.

### Path matching (avoid `ERR_MODULE_NOT_FOUND`)

The directory name on EC2 must match exactly what the local `package.json` references in its `scripts.<name>` value. Concretely:

```jsonc
// package.json on the dev box
"scripts": {
  "scrape:nll-schedule": "tsx scripts/nll-schedule-scraper.ts"
}
```

…is shipped to the EC2's `/opt/laxscraper/package.json`. When `npm run scrape:nll-schedule` runs from `/opt/laxscraper/`, Node resolves `./scripts/nll-schedule-scraper.ts` *relative to the package directory*. So you MUST place the scripts at `/opt/laxscraper/scripts/`, **not** `/opt/laxscraper/scrapers/`. The CDK `userData` and the deploy script must agree on this convention.

Rule of thumb: pick the on-EC2 layout to match `package.json`, not vice versa, because the same `package.json` is also used for local `npm run` and EAS hosting.

### Chromium / Puppeteer on Amazon Linux 2023

`dnf install chromium` does **not** work on AL2023 (no package). Two-step setup:

1. **`userData` installs only the shared libs Puppeteer's bundled Chrome will dlopen at runtime:**
   ```bash
   dnf install -y \
     nss libgbm libdrm libxkbcommon at-spi2-atk gtk3 cups-libs alsa-lib \
     mesa-libgbm libXcomposite libXcursor libXdamage libXext libXi libXtst \
     libXrandr libXScrnSaver pango cairo dbus-glib atk \
     liberation-fonts liberation-serif-fonts liberation-mono-fonts
   ```
2. **Deploy step runs `npx puppeteer browsers install chrome`** — fetches the binary that matches the installed `puppeteer` version into `~/.cache/puppeteer/`.

The advantage of letting Puppeteer install its own Chrome: the binary's ABI always matches the npm package — no surprise mismatches after a Chromium minor bump.

### CDK cross-stack ingress (avoiding the cyclic reference)

When a worker stack (`Lax-scraper-staging`) needs to reach a resource owned by another stack (`Lax-staging`'s RDS SG), the naive approach fails:

```ts
// ❌ inside Lax-scraper-staging: causes Lax-staging to depend on Lax-scraper-staging
props.dbSecurityGroup.addIngressRule(
  ec2.Peer.ipv4(`${eip.ref}/32`),
  ec2.Port.tcp(5432),
);
// CDK attaches the Ingress resource to the SG's owner stack (Lax-staging),
// which then needs to read EIP from Lax-scraper-staging — and Lax-staging is
// already a dependency of Lax-scraper-staging, so synth fails with cycle.
```

Use the L1 construct directly so the ingress resource lives in the consuming stack:

```ts
// ✅ inside Lax-scraper-staging
new ec2.CfnSecurityGroupIngress(this, "ScraperToRdsIngress", {
  groupId: props.dbSecurityGroup.securityGroupId,
  ipProtocol: "tcp",
  fromPort: 5432,
  toPort: 5432,
  cidrIp: `${eip.ref}/32`,
  description: "Scraper EC2 → RDS staging",
});
```

Allocate a stable IP for the worker so the rule has a deterministic source:

```ts
const eip = new ec2.CfnEIP(this, "ScraperEip");
new ec2.CfnEIPAssociation(this, "ScraperEipAssoc", {
  eip: eip.ref,
  instanceId: scraperServer.instance.instanceId,
});
```

### Cross-VPC DB access (when peering won't work)

If your worker VPC's CIDR overlaps the API VPC's, peering is impossible. Pragmatic alternatives:

1. **RDS publicly accessible + tight SG ingress** (chosen for staging): set `publiclyAccessible: true`, then narrow the RDS SG to *just* the worker's EIP. SSL still required (`DB_SSL=true`).
2. **VPC Endpoint / PrivateLink**: more involved, but production-grade.
3. **Re-architect** worker to call API instead of DB: cleanest long-term but blocks on API endpoint design.

Document which option you chose in `infra/README.md` — future agents WILL ask why RDS is public.

### EAS URL rotation

Every `eas hosting:deploy` mints a fresh URL pattern: `https://<slug>--<random>.expo.app`. Two consequences:

1. **Server CORS must use a regex pattern**, not an exact-match list:
   ```bash
   CORS_EXTRA_ORIGIN_PATTERNS=^https://statlinemanagerwebapp(--[a-z0-9]+)?\.expo\.app$
   ```
2. **Don't paste the rotated URL anywhere durable** (no DNS records, no `--alias` unless you've reserved one). Use the stable `https://<slug>.expo.app` URL when possible.

`server/laxAPI-05/src/app.mts`'s CORS function is built to accept *both* `CORS_EXTRA_ORIGINS` (comma-sep exact) and `CORS_EXTRA_ORIGIN_PATTERNS` (comma-sep regex). Always populate the pattern for EAS-hosted webApps.

### CDK userData: in-place update vs EC2 replacement

`cdk diff` flags `[~] AWS::EC2::Instance ... may be replaced` whenever userData changes. **In practice, with `aws-cdk-lib.aws_ec2.Instance`, CFN often does an in-place metadata update WITHOUT replacing the EC2.** Two real-world consequences from the May 2026 split-key rollout:

| What CDK changed | What CFN actually did | Impact on running app |
|---|---|---|
| Added 2 secrets, IAM policy, userData (3 new env vars) | In-place update, instance ID unchanged, completed in 77s | App code untouched; **but** the live `.env` is still the old one until you patch it. The new userData will only run on the next fresh boot. |

So the post-deploy decision tree:

```
cdk deploy completes →
  was the EC2 instance replaced? (compare instance ID before/after)
    YES → /opt/<app>/server/ is empty. Re-run `npm run deploy:staging:cdk`
          to push the app code. Wait for ALB target health.
    NO  → app code intact, but .env still stale.
          Hot-patch .env on the live box (see "Idempotent .env hot-patch"),
          then `sudo systemctl restart <unit>`.
```

Verify which path you're on:

```bash
aws ec2 describe-instances \
  --filters "Name=tag:aws:cloudformation:stack-name,Values=Lax-staging" \
            "Name=instance-state-name,Values=running" \
  --query "Reservations[].Instances[].[InstanceId,LaunchTime]" --output table
```

If `LaunchTime` is recent → CFN replaced the box → redeploy app code. If `LaunchTime` is unchanged from before deploy → in-place update → hot-patch and restart.

### Idempotent `.env` hot-patch (when CDK does in-place update)

Use this pattern from a deploy script or one-shot SSH session:

```bash
# 1. Fetch the new value(s) from Secrets Manager (no echo of secret to stdout)
NEW_KEY=$(aws secretsmanager get-secret-value \
  --secret-id laxfan/staging/api-key-mobile \
  --region us-east-1 --query SecretString --output text \
  | jq -r .apiKey)

# 2. Idempotent replace-or-append (works whether the line is already present or not)
sudo sed -i '/^APP_API_KEY_MOBILE=/d' /opt/laxfan/server/.env
echo "APP_API_KEY_MOBILE=$NEW_KEY" | sudo tee -a /opt/laxfan/server/.env >/dev/null

# 3. Restart and verify the running PROCESS picked it up
sudo systemctl restart laxapi.service
sleep 3
sudo systemctl is-active laxapi.service     # → expect "active"

# 4. Confirm the new var is in the running process's environ — NOT just .env
PID=$(sudo systemctl show -p MainPID --value laxapi.service)
sudo tr '\0' '\n' < /proc/$PID/environ | grep "^APP_API_KEY_MOBILE="
```

**Why the `/proc/<PID>/environ` step matters:** values in `.env` ≠ values in the running process until you restart. Skipping the verification step has bitten us before — `.env` looked right, restart was forgotten, debugging went sideways.

### Auth gate smoke matrix (post-rotation / post-deploy)

After any change to API keys or auth middleware, run this 5-row matrix to verify:

```bash
QUERY='{"query":"{ __typename }"}'
for label in no-key legacy mobile webapp wrong-key; do
  case "$label" in
    no-key)    KEY="" ;;
    legacy)    KEY="$LEGACY" ;;
    mobile)    KEY="$MOBILE" ;;
    webapp)    KEY="$WEBAPP" ;;
    wrong-key) KEY="not-a-real-key-12345" ;;
  esac
  HEADER=()
  [[ -n "$KEY" ]] && HEADER=(-H "x-api-key: $KEY")
  code=$(curl -sS -o /dev/null -w "%{http_code}" -m 5 \
    -X POST https://staging-api.laxfanapp.com/graphql \
    -H "Content-Type: application/json" \
    -H "apollo-require-preflight: true" \
    "${HEADER[@]}" -d "$QUERY")
  printf "  %-12s -> HTTP %s\n" "$label" "$code"
done
```

Expected: `no-key 403 / legacy 200 / mobile 200 / webapp 200 / wrong-key 403`.

### APQ `PersistedQueryNotFound` is NOT an error

When you fire a hash-only query at a freshly-restarted server, expect:

```json
{"errors":[{"message":"PersistedQueryNotFound","extensions":{"code":"PERSISTED_QUERY_NOT_FOUND"}}]}
```

This is the **first half of normal APQ flow**. Apollo's persistedQueryLink in the client is built to:
1. Send hash only.
2. Receive `PersistedQueryNotFound`.
3. Re-send full query + hash.
4. Server caches mapping in-memory.
5. Subsequent requests are hash-only.

So when smoke-testing APQ via curl, send the FULL query + extensions on the first call. If you see `PersistedQueryNotFound` and panic, you've forgotten that the server's in-memory hash cache resets on every restart (it's not persisted).

This also means: don't use `PersistedQueryNotFound` rate as an alarm metric — there's an expected baseline of one per cold-cache client.

### ALB health check path: `/healthz` vs Apollo built-in

Two valid patterns:

**Option A** (custom): Add `app.get('/healthz', (_, res) => res.json({ ok: true }))` and point the target group at `/healthz`. Trivially extends to deeper checks (DB ping, etc.).

**Option B** (Apollo built-in): Use `/.well-known/apollo/server-health` — Apollo Server returns 200 if the server is alive. This is what the LaxFan API ALB uses today (`HealthCheckPath: /.well-known/apollo/server-health`).

Option B is enough for "the server process is up". Option A is what you want when you need a deeper "DB reachable, queue not backed up" check.

Don't rely on `/` — Apollo returns 404 there (or 405 if introspection is off), which marks targets unhealthy.

### Pre-deploy: cyclic-dep + ALB-health-check sanity

Before `cdk deploy <NewStack>`:

```bash
cd infra
npx cdk synth <NewStack>     # catches cyclic refs early
npx cdk diff <NewStack>      # review IAM, userData, SG changes
```

After deploy, before declaring victory:

```bash
# ALB target group health
aws elbv2 describe-target-health \
  --target-group-arn $(aws elbv2 describe-target-groups --names <tg-name> --query 'TargetGroups[0].TargetGroupArn' -o text)

# Service health on the box
ssh -i ~/.ssh/<key>.pem ec2-user@<host> 'sudo systemctl status <unit>'

# Tail journal for the first 60s of boot
ssh -i ~/.ssh/<key>.pem ec2-user@<host> 'sudo journalctl -u <unit> -n 100 --no-pager'
```

## Relevant Documentation

- `server/laxAPI-05/README.md` — server deploy commands, AWS layout
- `webApps/stat-line-manager/EAS_HOSTING.md` — EAS Hosting quickstart, env var matrix
- `webApps/stat-line-manager/AWS_API_KEY_EXPO_SETUP.md` — full walk-through of API key wiring
- `scripts/deploy-server.sh` — server deployment script (`--env staging|prod`, `--target cdk|legacy`)
- `scripts/deploy-staging-data.sh` — end-to-end staging data refresh
- `scripts/deploy-scraper.sh` — scraper service deploy (`--env staging|prod`)
- `server/laxAPI-05/scripts/copy-schema-to-staging.sh` — schema + selective row-data copy
- `infra/lib/stacks/lax-scraper-stack.ts` — reference for cross-stack ingress + EIP pattern
- `infra/lib/constructs/lax-scraper-server.ts` — reference for AL2023 + Chromium userData
- `infra/` — CDK definitions for the AWS stacks
