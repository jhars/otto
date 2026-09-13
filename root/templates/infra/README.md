# Otto Infra Blueprint (Option B)

Account-agnostic AWS CDK app that stands up the **Option B** hosting topology:
one live environment, **no load balancer** (Caddy terminates TLS on each box),
one **managed RDS PostgreSQL** shared by the API and the worker/scraper,
**Graviton** compute, two Cognito pools, and **GitHub → OIDC → SSM** deploys.

Full rationale, cost model, and cheaper/more-expensive alternatives:
[`docs/OTTO_HOSTING_INFRASTRUCTURE_GUIDE.md`](../../docs/OTTO_HOSTING_INFRASTRUCTURE_GUIDE.md).

> This is the template that fills a project's `infra/` role slot. Copy it into a
> new project (or let `otto init` scaffold it), then edit the config block.

## Layout

```
infra/
├── bin/infra.ts                       # wires config → the 5 stacks
├── lib/config/hosting-config.ts       # THE per-account config (edit this)
├── lib/user-data.ts                   # shared EC2 bootstrap (Node, Caddy, systemd)
├── lib/constructs/
│   ├── network.ts                     # VPC + security groups
│   ├── database.ts                    # RDS PostgreSQL
│   ├── scraped-data-bucket.ts         # S3 worker→API handoff
│   ├── app-server.ts                  # API EC2 + EIP + DNS
│   ├── worker-server.ts               # scraper EC2 + EIP + DNS + DB ingress
│   └── github-deployer.ts             # OIDC provider + deployer role
├── lib/stacks/                        # network / data / app / worker / cicd
└── pipeline/deploy.yml                # → move to repo-root .github/workflows/
```

Stack dependency order: **network → data → { app, worker }**, plus a standalone
**cicd** stack.

## Prerequisites

- Node 18+ and the AWS CDK (`npx cdk`), AWS credentials for the target account.
- An existing **Route 53 public hosted zone** for your domain.
- Two **Cognito user pools** (dev + prod) created; note their IDs/client IDs.

## Configure (the only per-account step)

Edit `lib/config/hosting-config.ts` → `exampleConfig()` and replace every
`PLACEHOLDER_*`:

- `account`, `region`, `hostedZoneDomain`, `apiDomain`, `scraperDomain`
- `scrapedDataBucketName` (globally unique)
- `cognito.dev` / `cognito.prod` pool + client IDs
- `gitHub.owner` / `gitHub.repo` (scopes the OIDC trust policy)
- instance sizes (defaults are Graviton `t4g.micro` / `t4g.small` / `db.t4g.micro`)

`account`/`region` also read from `CDK_DEFAULT_ACCOUNT` / `CDK_DEFAULT_REGION`.

## Deploy

```bash
npm install
npm run build

npx cdk bootstrap aws://<ACCOUNT_ID>/<REGION>   # once per account/region

npm run deploy:network
npm run deploy:data
npm run deploy:app
npm run deploy:worker
npm run deploy:cicd        # prints DeployerRoleArn
# or: npm run deploy       # all at once (cdk deploy --all)
```

TLS is issued automatically by Caddy/Let's Encrypt on first request once the
`api.`/`scraper.` A-records resolve — **no ACM certificate required**.

## Wire up CI/CD

1. Deploy the `*-cicd` stack; copy the **`DeployerRoleArn`** output.
2. In GitHub → repo **Settings → Secrets and variables → Actions**:
   - Secret `AWS_DEPLOY_ROLE_ARN` = that ARN.
   - Variable `AWS_REGION` = your region (optional; defaults to `us-east-1`).
3. Move `pipeline/deploy.yml` to `.github/workflows/deploy.yml` at the **repo root**.
4. Push to `main` → the workflow assumes the role via OIDC and deploys the API +
   worker via SSM Run Command (no inbound SSH).

## Application deploy contract

The bootstrap expects each service's built entrypoint at
`build/app.mjs` under its working dir (`/opt/app/server`, `/opt/worker/server`)
and reads env from a co-located `.env` (written at first boot from Secrets
Manager). Adjust `lib/user-data.ts` (`appSystemdUnit`) and `deploy.yml` if your
app's build output or start command differ.

## Notes & guardrails

- **One GitHub OIDC provider per account.** If yours already has one, pass its
  ARN to `CicdStack` (`existingProviderArn`) so CDK reuses instead of duplicating.
- **RDS deletion protection** is on by default (`dbDeletionProtection: true`);
  the DB + bucket use `RETAIN` in that mode. Flip it off for throwaway envs.
- **SSH is off by default** (SSM only). Set `allowSsh` + `sshAllowedCidrs` +
  `sshKeyName` if you truly need it.
- Costs ≈ **$47/mo** on-demand (us-east-1 list); a Compute Savings Plan / RDS RI
  trims ~30–35% more. See the guide for the line-item breakdown.
