---
description: Cybersecurity features -- add, audit, rotate, or debug security across all layers and environments
---

Anything pertaining to **cybersecurity features** across the full stack. This command orchestrates security work that must be correlated across client, server, webApps, and deployment environments (local dev, staging, production).

## What This Command Is

`/gmf-cyber-sec` is a **security orchestration command** that acts as an a la carte menu of security features. Use it to add new protections, audit current posture, rotate credentials, or debug authentication failures.

## When to Use

- **Adding a security feature** — "Add rate limiting" or "Enable CSRF protection"
- **Auditing security posture** — "What's currently active in production?"
- **Rotating credentials** — "Rotate the API key for production"
- **Debugging auth failures** — "Users getting 403 errors" or "WebSocket won't connect"
- **Key management** — Understanding where secrets live and how they flow
- **Security review** — Pre-launch or periodic checkup

## Setup Wizard (First Run)

On first invocation (or with `--wizard`), run a profiling questionnaire to generate a tailored recommendation:

**1. Application Profile:**
- App type (consumer social, B2B SaaS, internal tool, gaming/fantasy)
- Data sensitivity (financial, PII-only, competitive/game data, mostly public)
- Current user scale (pre-launch, early, growing, at-scale)

**2. Threat Model:**
- Primary threats (casual abuse, competitive gaming, targeted attacks, compliance)
- WebApp access model (public, internal-only, semi-trusted admins)
- Real-time feature criticality (core, nice-to-have, minimal)

**3. Operational Constraints:**
- Team size (solo, small, medium)
- Deploy cadence (CI/CD, weekly, ad-hoc)
- Budget tolerance (zero, low, moderate)
- Maintenance capacity (set-and-forget, monthly, active)
- OTA update capability (active, available, none)
- Prior incidents (none, minor, concerning)

**4. Output:** Prioritized "implement now / soon / defer" list saved to `resources/docs/SECURITY_PROFILE.md`.

## Security Feature Registry

| Feature | Local | Staging | Prod | Tier | File(s) |
|---------|-------|---------|------|------|---------|
| CORS origin allowlist | OFF (all origins) | ON | ON | 1 | `server/laxAPI-05/src/app.mts` |
| CSRF prevention | ON | ON | ON | 1 | `server/laxAPI-05/src/app.mts` |
| helmet HTTP headers | ON | ON | ON | 1 | `server/laxAPI-05/src/app.mts` |
| x-api-key (HTTP) | OFF (no key set) | ON | ON | 1 | `server/laxAPI-05/src/app.mts` |
| x-api-key (WebSocket) | OFF (no key set) | ON | ON | 1 | `server/laxAPI-05/src/app.mts` |
| Cognito JWT (mutations) | OFF (no pool set) | ON | ON | 2 | `server/laxAPI-05/src/app.mts` |
| Query depth limit (7) | ON | ON | ON | 2 | `server/laxAPI-05/src/app.mts` |
| Query complexity limit (2000) | ON | ON | ON | 2 | `server/laxAPI-05/src/app.mts` |
| Rate limiting (100/min prod) | OFF (1000/min) | ON (1000/min) | ON (100/min) | 2 | `server/laxAPI-05/src/app.mts` |
| Introspection disabled | OFF (enabled) | ON (disabled) | ON (disabled) | 2 | `server/laxAPI-05/src/app.mts` |
| APQ (persisted queries) | ON | ON | ON | 3 | `client/laxFan/App.tsx`, `webApps/stat-line-manager/App.tsx` |
| Operation allowlisting | OFF | OFF | ON | 3 | `server/laxAPI-05/src/security/allowlistPlugin.mts` |
| Audit logging | OFF | ON | ON | 3 | `server/laxAPI-05/src/app.mts` |
| Separate API keys | -- | -- | -- | 3 | CDK + Secrets Manager + EAS env |

## Tiered Security Menu (Universal)

**Tier 1 -- Baseline (every app):**
- [ ] CORS origin allowlist
- [ ] CSRF prevention (Apollo built-in)
- [ ] HTTP security headers (helmet)
- [ ] API key gate on all transports (HTTP + WebSocket)
- [ ] Secrets in a vault (Secrets Manager, not hardcoded)

**Tier 2 -- Defense in Depth (once you have users):**
- [ ] Query depth limiting
- [ ] Query complexity analysis
- [ ] Rate limiting
- [ ] JWT/auth required for mutations
- [ ] Network perimeter (SSH CIDRs, security groups)
- [ ] Introspection disabled in production

**Tier 3 -- Production Hardening (before public launch):**
- [ ] Automatic Persisted Queries (APQ)
- [ ] Operation allowlisting (reject unknown queries)
- [ ] Audit logging (who did what)
- [ ] Per-client API keys (independent rotation)

**Tier 4 -- Enterprise (at scale):**
- [ ] WAF (Web Application Firewall)
- [ ] mTLS / client certificates
- [ ] Managed PQL (Apollo GraphOS)
- [ ] Per-user rate limiting
- [ ] Automated key rotation (Lambda + EventBridge)
- [ ] API Gateway fronting the ALB

## Cross-Layer Correlation Map

When changing a security feature, these files typically change together:

### API Key Change
1. **AWS Secrets Manager** (source of truth)
2. `infra/lib/constructs/lax-server.ts` (EC2 bootstrap reads secret + injects env)
3. `infra/lib/constructs/lax-scraper-server.ts` (scraper EC2 same flow, separate key OK)
4. `server/laxAPI-05/src/app.mts` (validates at runtime, both HTTP + WS transports)
5. `server/laxScraper-01/src/app.mts` (scraper validates same way)
6. **EAS environment variables** (client build injection — `EXPO_PUBLIC_APP_API_KEY` and/or `EXPO_PUBLIC_APP_API_KEY_WEBAPP`)
7. `client/laxFan/App.tsx` (sends in HTTP headers + `wsLink.connectionParams`)
8. `webApps/stat-line-manager/App.tsx` (sends in HTTP + WS connectionParams; both API and scraper links)

### Cognito/Auth Change
1. **AWS Cognito Console** (pool/client config)
2. `infra/lib/config/environments.ts` (pool/client IDs)
3. `client/laxFan/src/amplifyConfig.ts` (Amplify config)
4. `server/laxAPI-05/src/app.mts` (`requireAuthForMutationsPlugin` JWT verification)

### CORS/Network Change
1. `server/laxAPI-05/src/app.mts` (`CORS_EXTRA_ORIGINS` + `CORS_EXTRA_ORIGIN_PATTERNS`)
2. `server/laxScraper-01/src/app.mts` (same env-driven CORS)
3. `infra/lib/constructs/lax-vpc.ts` / `lax-scraper-vpc.ts` (security groups)
4. ALB listener rules (if applicable)

### Operation Allowlist Update
1. Client code (add/change query or mutation in any client — mobile, webApp, or `@scraper`-routed)
2. Run `npm run codegen` in `server/laxAPI-05/` (auto-regenerates manifest via `postcodegen` hook)
3. Verify the new operation hash appears in `server/laxAPI-05/src/security/operation-manifest.json`
4. Deploy server with new manifest BEFORE deploying client (else prod will reject the new query)

## Key Management Runbook

### Where secrets live

| Secret | Location | Accessed By |
|--------|----------|-------------|
| API Key (prod) | Secrets Manager: `laxfan/prod/api-key` | EC2 user data -> `.env` |
| API Key (staging) | Secrets Manager: `laxfan/staging/api-key` | EC2 user data -> `.env` |
| DB Credentials | Secrets Manager: `laxfan/<env>/db-credentials` | EC2 user data -> `.env` |
| Cognito Pool IDs | `infra/lib/config/environments.ts` | Hardcoded (not secret) |
| Client API Key | EAS env: `EXPO_PUBLIC_APP_API_KEY` | Build-time embed |

### Rotation Procedure (Annual or Event-Triggered)

1. Generate new key in Secrets Manager
2. Restart EC2 (picks up new key from Secrets Manager)
3. Update EAS environment variable for the client
4. Push OTA update or wait for next app store build
5. Keep old key valid for 7-day grace period
6. Remove old key after grace period

## Implementation Notes (battle-tested)

### WebSocket API key enforcement

Apollo Server's HTTP middleware checks `x-api-key` from headers, but **subscriptions use a separate transport**. You must enforce auth in the WS context callback, not assume HTTP middleware applies:

```ts
// server-side
useServer(
  {
    schema,
    context: async ({ connectionParams }) => {
      const key = connectionParams?.["x-api-key"];
      if (!key || !VALID_KEYS.has(key as string)) {
        throw new Error("Unauthorized: missing or invalid API key");
      }
      return { apiKey: key };
    },
  },
  wsServer,
);
```

Client side — pass the key in `connectionParams`, NOT just in fetch headers:

```ts
const wsLink = new GraphQLWsLink(
  createClient({
    url: WS_URL,
    connectionParams: {
      "x-api-key": process.env.EXPO_PUBLIC_APP_API_KEY,
    },
  }),
);
```

Forgetting this is the #1 reason "subscriptions silently don't work in staging but do locally" — local has no key gate, staging does.

### CSRF prevention (Apollo built-in)

Set `csrfPrevention: true` in the `ApolloServer` constructor. Then any client doing `text/plain` or multipart requests must send `apollo-require-preflight: true`. JSON requests with proper `Origin` headers pass automatically. No client-side change is usually needed for vanilla Apollo Client over `fetch`.

### Helmet + Apollo Sandbox

Helmet's default CSP blocks Apollo Sandbox's inline scripts. Two strategies:

```ts
// Production: drop Sandbox/playground entirely (and disable introspection):
app.use(helmet());
new ApolloServer({ introspection: false, plugins: [ApolloServerPluginLandingPageProductionDefault()] });

// Dev/staging: relax CSP to keep Sandbox usable:
app.use(helmet({ contentSecurityPolicy: false }));
```

Pattern in `app.mts`: choose based on `NODE_ENV === "production"`.

### Query depth + complexity limits

```ts
import depthLimit from "graphql-depth-limit";
import { createComplexityLimitRule } from "graphql-validation-complexity";

const validationRules = [
  depthLimit(7),
  createComplexityLimitRule(2000, {
    onCost: (cost) => debug(`query cost: ${cost}`),
  }),
];

new ApolloServer({ schema, validationRules, ...rest });
```

Set the limits high enough that legitimate codegen queries pass. The codegen schema dump itself is a giant introspection query — if you're getting `query exceeds complexity limit` during `npm run codegen`, temporarily bump the limit (or use `codegen:direct` against the local schema file rather than the live server).

### Rate limiting

```ts
import rateLimit from "express-rate-limit";

app.use(
  "/graphql",
  rateLimit({
    windowMs: 60_000,
    max: process.env.NODE_ENV === "production" ? 100 : 1000,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);
```

Mount **before** `expressMiddleware(server)`. Rate limit is per-IP by default — for multi-tenant apps, key on `x-client-id` or auth subject instead.

### Automatic Persisted Queries (APQ)

Client (Apollo Client):

```ts
import { createPersistedQueryLink } from "@apollo/client/link/persisted-queries";
import { sha256 } from "crypto-hash";

const persistedQueryLink = createPersistedQueryLink({ sha256 });
const link = from([persistedQueryLink, authLink, httpLink]);
```

Server: APQ is enabled by default in Apollo Server 4 unless you've explicitly disabled the cache. Pair with operation allowlisting for stronger guarantees.

### Operation allowlist plugin

The plugin reads `operation-manifest.json` (a generated `{ "<sha256>": "<operationName>" }` map) and rejects any incoming operation hash not in the manifest:

```ts
// server/laxAPI-05/src/security/allowlistPlugin.mts
export const operationAllowlistPlugin: ApolloServerPlugin = {
  async requestDidStart(ctx) {
    return {
      async didResolveOperation({ request, operationName }) {
        if (process.env.NODE_ENV !== "production") return;
        const hash = request.extensions?.persistedQuery?.sha256Hash;
        if (!hash || !MANIFEST[hash]) {
          throw new GraphQLError("Operation not in allowlist", {
            extensions: { code: "OPERATION_NOT_ALLOWED", http: { status: 403 } },
          });
        }
      },
    };
  },
};
```

Generation: `scripts/generate-operation-manifest.mts` walks `client/laxFan/src/`, `webApps/*/src/`, hashes every `gql\`...\`` literal, writes the JSON. Wired in via the API server's `package.json`:

```jsonc
"postcodegen": "tsx scripts/generate-operation-manifest.mts"
```

So `npm run codegen` regenerates the manifest automatically. **Always deploy the server (with the new manifest) before the client that uses the new operation.**

### Audit logging plugin

Lightweight pattern — log per-request metadata in `willSendResponse`:

```ts
export const auditLoggingPlugin: ApolloServerPlugin = {
  async requestDidStart() {
    const start = Date.now();
    return {
      async willSendResponse({ request, response, contextValue }) {
        if (process.env.NODE_ENV === "development") return;
        const durationMs = Date.now() - start;
        const errors = (response.body.kind === "single" && response.body.singleResult.errors) || [];
        logger.info({
          op: "graphql.request",
          operationName: request.operationName,
          clientId: contextValue?.clientId,
          userId: contextValue?.userId,
          durationMs,
          errorCount: errors.length,
        });
      },
    };
  },
};
```

Send to CloudWatch / Datadog via your standard logger; don't roll a custom transport here.

### Per-client API keys (independent rotation)

Generate **separate** secrets per client so a compromised webApp key doesn't force a mobile-app rotation:

```ts
// CDK
const apiKeyMobile = new secretsmanager.Secret(this, "ApiKeyMobile", {
  generateSecretString: { excludePunctuation: true, passwordLength: 40 },
});
const apiKeyWebapp = new secretsmanager.Secret(this, "ApiKeyWebapp", {
  generateSecretString: { excludePunctuation: true, passwordLength: 40 },
});
// inject both ARNs into EC2 userData; userData fetches & writes to .env
```

Server-side, `identifyClient` picks the right key based on a request fingerprint (User-Agent, `x-client-id` header, etc.) and validates against the matching env var:

```ts
function identifyClient(req: Request): "mobile" | "webapp" | null {
  const id = req.headers["x-client-id"];
  if (id === "lax-fan-mobile") return "mobile";
  if (id === "stat-line-manager") return "webapp";
  return null;
}

function validateApiKey(req: Request, key: string): boolean {
  const client = identifyClient(req);
  if (client === "mobile") return key === process.env.APP_API_KEY_MOBILE;
  if (client === "webapp") return key === process.env.APP_API_KEY_WEBAPP;
  // legacy fallback during rollout
  return key === process.env.APP_API_KEY;
}
```

Roll out in this order: server-side `_MOBILE` and `_WEBAPP` env vars present alongside legacy `APP_API_KEY` → deploy clients with the new keys → drop legacy.

### Multi-server: scraper has its own auth surface

The decoupled scraper (`server/laxScraper-01/`) is a **separate Apollo server** and needs the same Tier 1 protections wired in independently:

- Its own `helmet`, rate limit, CORS env vars, `csrfPrevention`.
- Its own `APP_API_KEY` (can match the API's, but ideally a **third** key so a compromise in one doesn't compromise the other).
- Same WS-context API key check pattern as above.
- It's NOT typically behind Cognito-JWT — server-to-server calls from the API are easier with API key only.

When auditing security posture, audit BOTH servers. A 100% locked-down API EC2 with a wide-open scraper EC2 is a security hole.

### Pre-deploy security checklist

- [ ] `cdk diff` reviewed — no unintended security group ingress widening
- [ ] `operation-manifest.json` regenerated via `postcodegen` hook (if any client query was added/changed)
- [ ] No production-only code paths gated by `NODE_ENV` were enabled in dev (e.g., allowlist plugin, audit logger)
- [ ] EAS env vars updated for any rotated key (mobile + webapp profiles separately)
- [ ] CORS allowlist still covers the new EAS deploy URL pattern
- [ ] WS endpoint tested with the new key (subscription handshake completes)

### Post-deploy verification recipes

**1. 5-row auth gate matrix.** After any change to API keys or auth middleware, confirm both the 200 paths and the 403 paths still behave correctly:

```bash
QUERY='{"query":"{ __typename }"}'
LEGACY=...; MOBILE=...; WEBAPP=...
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

Expected: `no-key 403 / legacy 200 / mobile 200 / webapp 200 / wrong-key 403`. Any deviation from this is a bug — investigate before declaring the deploy complete.

**2. Process environ verification.** Confirm the live process actually picked up the new keys (NOT just that `.env` is correct):

```bash
ssh ec2-user@<host> '
  PID=$(sudo systemctl show -p MainPID --value laxapi.service)
  sudo tr "\0" "\n" < /proc/$PID/environ | grep -E "^APP_API_KEY"
'
```

**3. Manifest contents check.** When verifying which operations are in the allowlist, search by *concept* (case-insensitive) rather than guessing the exact PascalCase name:

```python
# python is reliable for json + grep across operation names
import json
m = json.load(open('server/laxAPI-05/src/security/operation-manifest.json'))
for h, n in m.items():
  if 'rescrape' in n.lower() or 'faceoff' in n.lower():
    print(f'  ✅ {n}')
```

The naming trap: a build plan summary may suggest `RescrapeFaceoffsForGame`, but the actual operation may be `RescrapeNllstatsFaceoffs`. Substring-match avoids this miss.

### APQ first-request behavior (don't mistake it for a regression)

A hash-only POST to a freshly-restarted server returns:

```json
{"errors":[{"message":"PersistedQueryNotFound","extensions":{"code":"PERSISTED_QUERY_NOT_FOUND"}}]}
```

This is **not an error**, it's the first half of the APQ handshake:

1. Client sends hash only.
2. Server says `PersistedQueryNotFound` (in-memory cache miss; cache resets on restart).
3. Client re-sends full query + hash.
4. Server caches mapping in memory.
5. Subsequent requests are hash-only.

When smoke-testing APQ via curl, send the FULL query + extensions on the first call:

```bash
HASH=$(python3 -c "import json; print([h for h,n in json.load(open('manifest.json')).items() if n=='OpName'][0])")
curl ... -d "{\"operationName\":\"OpName\",\"query\":\"<full query>\",\"variables\":{...},\"extensions\":{\"persistedQuery\":{\"version\":1,\"sha256Hash\":\"$HASH\"}}}"
```

Don't alarm on `PersistedQueryNotFound` rate — there's an expected baseline of 1 per cold-cache client.

### CDK secret pattern: single string vs structured JSON

When defining a Secrets Manager secret in CDK, choose your `generateSecretString` shape based on how userData / app code will read it:

**Plain string** (good for: simple single-value secrets like database passwords used directly):
```ts
new secretsmanager.Secret(this, "ApiKey", {
  generateSecretString: { excludePunctuation: true, passwordLength: 40 },
});
// userData: APP_API_KEY=$(aws ... --output text)
```

**Structured JSON** (good for: multi-field secrets, or values you'll extract with `jq -r .field`):
```ts
new secretsmanager.Secret(this, "ApiKeyMobile", {
  generateSecretString: {
    secretStringTemplate: JSON.stringify({ apiKey: "" }),
    generateStringKey: "apiKey",
    excludePunctuation: true,
  },
});
// userData: APP_API_KEY_MOBILE=$(aws ... --output text | jq -r .apiKey)
```

If you mismatch the two — e.g. created with plain string but userData calls `jq -r .apiKey` — `jq` returns the literal string `null` and your env var ends up as `null`. The legacy `APP_API_KEY` and the new split keys in this codebase happen to BOTH use the structured form (so userData uniformly extracts `.apiKey`). Stay consistent.

### Trap: CDK auto-generated secret names

CDK appends a random 6-char suffix to secrets that don't have an explicit `secretName` (e.g. `laxfan/staging/api-key-mobile-ro5yV6`). Two consequences:

1. **Looking up by exact name fails.** Use substring match:
   ```bash
   aws secretsmanager list-secrets \
     --query "SecretList[?contains(Name, 'api-key-mobile')].[Name,ARN]" --output table
   ```
2. **Don't pin the suffix anywhere.** Use the ARN (returned by CDK CFN outputs) when you need a stable handle, not the name.

## Auto-Loaded Context

When `/gmf-cyber-sec` is invoked, load:
- `server/laxAPI-05/src/app.mts` (auth middleware, plugins)
- `server/laxAPI-05/src/security/allowlistPlugin.mts` (operation allowlist)
- `server/laxAPI-05/scripts/generate-operation-manifest.mts` (manifest generator)
- `server/laxScraper-01/src/app.mts` (scraper-side auth + CORS)
- `infra/lib/config/environments.ts` (per-env security config)
- `infra/lib/stacks/lax-environment-stack.ts` + `lax-scraper-stack.ts` (Secrets Manager wiring)
- `client/laxFan/App.tsx` + `webApps/stat-line-manager/App.tsx` (client auth headers + WS connectionParams)
- `resources/docs/TIER3_SECURITY_MAINTENANCE.md` (maintenance runbook)

## Related Commands

- `/gmf-staging` -- Staging server context (SSH, deploy)
- `/gmf-deploy` -- Push code/config to remote envs (server, scraper, webApp)
- `/gmf-env` -- Manage envs/secrets without orphaning values
- `/gmf-devOps` -- App-store/release operations
- `/gmf-server` -- General server work
- `/gmf-debug-server` -- Debugging server issues
