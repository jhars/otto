# Otto Hosting Infrastructure Guide

The reference blueprint for standing up a project's **devops / hosting infrastructure** on
AWS. It targets the universal Otto taxonomy (`client/`, `server/`, `webApps/`, `infra/`)
and is **account-agnostic**: everything is parameterized so the same blueprint deploys into
any AWS account by changing a config block, never code.

The default recommended posture is **Option B — "one live environment, no load balancer,
managed database, Graviton compute."** It is the cheapest topology that still keeps every
piece of production functionality (HTTPS + WebSockets, managed DB backups, a scraper
service, per-environment auth, CI/CD). Cheaper and more expensive alternatives are
documented at the end so a project can move up or down the cost/robustness curve
deliberately.

> Grounded in the reference implementation (LaxApp): a GraphQL API, a Postgres database, a
> Puppeteer-based scraper service, a static admin web app, and Cognito-based auth. Substitute
> your own apps into the same role slots — the topology does not change.

---

## 1. Design goals

| Goal | How Option B meets it |
| --- | --- |
| **Cheapest with full functionality** | ~1 live environment, no per-service load balancers, Graviton (`t4g`) instances, one shared database. |
| **Account-portable** | All account/region/domain/CIDR/sizing values live in one config block; no hard-coded ARNs. |
| **Secure by default** | No long-lived SSH keys in CI (GitHub OIDC → IAM); secrets in Secrets Manager; DB not publicly reachable except from the app/scraper. |
| **Managed data safety** | RDS with automated backups, point-in-time restore, encryption at rest, deletion protection. |
| **Simple deploys** | `git push` → GitHub Actions → SSM Run Command → `systemctl restart`. No bastion, no manual scp. |
| **Reproducible** | Infrastructure as Code (AWS CDK, TypeScript) in the `infra/` role slot. |

**Use this blueprint when** you have one product with a small-to-medium always-on backend,
a single database, an optional background/scraper worker, and a static web app — i.e. the
typical Otto project. **Do not** use it unmodified for multi-region, high-availability, or
high-traffic workloads (see [§8 More expensive options](#8-more-expensive-options)).

---

## 2. Option B reference architecture

```
                          Route 53 (hosted zone: example.com)
                                       │
                 api.example.com   scraper.example.com   app.example.com
                        │                  │                    │
              ┌─────────▼─────────┐ ┌──────▼──────────┐   ┌─────▼───────────────┐
              │  API EC2 (t4g.micro)│ │ Scraper EC2      │   │ Static web app      │
              │  Caddy :443 (TLS)  │ │ (t4g.small)      │   │ EAS Hosting OR      │
              │   └─ Node API :4000│ │ Caddy :443 (TLS) │   │ S3 + CloudFront     │
              │  systemd, SSM agent│ │  └─ Node svc:4001│   └─────────────────────┘
              └─────────┬──────────┘ │  Puppeteer/Chrome│
                        │            │  systemd, SSM    │
                        │            └───┬─────────┬────┘
                        │  Postgres:5432 │  EIP     │ s3:PutObject
                        ▼                ▼          ▼
              ┌───────────────────┐   (stable    ┌──────────────────┐
              │  RDS PostgreSQL   │◄── source IP  │ S3 scraped-data  │
              │  db.t4g.micro     │   allowlisted │ bucket           │
              │  single-AZ, gp3   │   in RDS SG)  └────────┬─────────┘
              │  encrypted+backups│                        │ s3:GetObject
              └───────────────────┘◄───────────────────────┘  (API ingests JSON)

  Auth: Cognito user pool (dev)  +  Cognito user pool (prod)     ← 2 pools, free tier
  CI/CD: GitHub → OIDC → IAM role → SSM Run Command → EC2 systemd restart
```

### Component inventory

| Layer | Choice | Why |
| --- | --- | --- |
| **Network** | 1 VPC, 2 public subnets, **0 NAT gateways** | NAT gateways cost ~$33/mo each; public subnets + security groups are sufficient here. |
| **API compute** | 1× EC2 `t4g.micro` (ARM), 20 GB gp3 | Runs the Node server under `systemd`; Caddy terminates TLS + proxies WSS. |
| **Scraper compute** | 1× EC2 `t4g.small` (ARM), 30 GB gp3, 1 EIP | Chromium needs ≥2 GB RAM; EIP gives a stable source IP to allowlist on the DB. |
| **Database** | 1× RDS PostgreSQL `db.t4g.micro`, single-AZ, gp3, encrypted | Managed backups + PITR. **One shared DB** for app *and* scraper. |
| **TLS / ingress** | **Caddy on each instance** (auto Let's Encrypt) | Replaces per-service ALBs (~$18–25/mo each). Handles HTTP→HTTPS + WebSocket upgrade. |
| **DNS** | Route 53 hosted zone + A-records → EIP/instance IP | One zone per project. |
| **Object storage** | S3 bucket for scraper→API data handoff | Scraper `PutObject`; API `GetObject` only (never write). |
| **Secrets** | AWS Secrets Manager (DB creds + API keys) | Injected into instance `.env` at boot via the instance IAM role. |
| **Auth** | 2× Cognito user pools (dev + prod) | Under the 50k-MAU free tier; MFA optional. |
| **Web app** | EAS Hosting *(free)* or S3 + CloudFront *(~$1–5/mo)* | Static export; no always-on server. |
| **CI/CD** | GitHub Actions + OIDC + SSM Run Command | No inbound SSH, no long-lived keys. |
| **Observability** | CloudWatch agent (metrics/logs) + `journald` | Optional; costs scale with log volume. |

### Key decisions

1. **No load balancer.** The single biggest recurring cost after redundant environments.
   Caddy on the box does TLS (auto-renewing Let's Encrypt certs) and proxies WebSockets.
   You lose managed health-checks/failover — acceptable for a single-instance service.
2. **One shared database.** The scraper does **not** need its own database; it reuses the
   app's Postgres for foreign-key lookups and streams raw output to S3.
3. **Graviton (`t4g`) everywhere.** ~20% cheaper than `t3` for equivalent specs; Amazon
   Linux 2023, Node 20, and Chromium all have arm64 builds.
4. **Instances are SSM-managed.** The instance role includes
   `AmazonSSMManagedInstanceCore`, so deploys and shell access go through Session Manager —
   no inbound SSH port required.
5. **Secrets never live in Git or the AMI.** They are pulled from Secrets Manager at boot
   and written to a root-owned `.env`.

### Approximate monthly cost (us-east-1, on-demand list prices)

| Line item | Spec | $/mo |
| --- | --- | --- |
| API EC2 | `t4g.micro` | 6.13 |
| API storage | 20 GB gp3 | 1.60 |
| API public IPv4 | $0.005/hr | 3.65 |
| RDS | `db.t4g.micro` single-AZ | 11.68 |
| RDS storage | 20 GB gp3 | 2.30 |
| Scraper EC2 | `t4g.small` | 12.26 |
| Scraper storage | 30 GB gp3 | 2.40 |
| Scraper public IPv4 (EIP) | $0.005/hr | 3.65 |
| S3 (scraped data) | few GB | ~1.00 |
| Secrets Manager | 4 secrets @ $0.40 | 1.60 |
| Route 53 | 1 hosted zone | 0.50 |
| Cognito | 2 pools, ≤50k MAU | 0.00 |
| **Total** | | **≈ $47/mo (~$561/yr)** |

> A 1-year no-upfront Compute Savings Plan trims ~30% off the EC2 lines (→ ~$40/mo). An RDS
> Reserved Instance trims ~35% off the database line. Prices exclude data transfer, taxes,
> and support, and are subject to AWS changes — treat as planning estimates.

---

## 3. Configuration block (the only thing that changes per account)

Model everything as data. In CDK this is a single typed object; in the reference
implementation it lives at `infra/lib/config/environments.ts`.

```ts
export interface HostingConfig {
  account: string;          // target AWS account ID
  region: string;           // e.g. "us-east-1"
  hostedZoneDomain: string; // e.g. "example.com" (Route 53 zone must exist)

  apiDomain: string;        // "api.example.com"
  scraperDomain: string;    // "scraper.example.com"
  webAppDomain?: string;    // "app.example.com" (if using S3+CloudFront)

  apiInstanceType: string;      // "t4g.micro"
  scraperInstanceType: string;  // "t4g.small"
  dbInstanceType: string;       // "db.t4g.micro"
  dbAllocatedStorageGb: number; // 20
  dbMultiAz: boolean;           // false (single-AZ for cost)

  cognito: {
    dev:  { userPoolId: string; clientId: string };
    prod: { userPoolId: string; clientId: string };
  };

  adminCidrs: string[];     // /32s allowed to reach SSH/admin (optional; SSM preferred)
  gitHubOidc: {
    owner: string;          // GitHub org/user
    repo: string;           // repo name (scopes the OIDC trust policy)
  };
}
```

**Portability rule:** No ARNs, account IDs, or domains are ever hard-coded in constructs.
Deploying into a new account = fill in a new `HostingConfig` and run `cdk deploy`.

---

## 4. Implementation blueprint (phased plan)

Each phase is independently deployable and reversible. Phases 1–5 are one CDK app; phase 6
is a GitHub Actions workflow; phase 7 is optional hardening.

### Phase 0 — Prerequisites (once per AWS account)
- [ ] Create/choose the target AWS account; create an admin/deployer IAM identity.
- [ ] Register or transfer the domain and create a **Route 53 hosted zone** for it.
- [ ] `cdk bootstrap aws://<ACCOUNT_ID>/<REGION>` (creates the CDK deploy toolkit stack).
- [ ] Decide region (single region for this blueprint).

### Phase 1 — Network + security groups
- [ ] VPC with 2 public subnets across 2 AZs (AZs required for the RDS subnet group), **0 NAT gateways**.
- [ ] Security groups:
  - `app-sg`: inbound 443 (and 80 for redirect) from `0.0.0.0/0`; inbound 22 only from `adminCidrs` (optional — prefer SSM).
  - `scraper-sg`: same as app-sg on 443/80.
  - `db-sg`: inbound 5432 **only** from `app-sg` and from the scraper EIP `/32`.

### Phase 2 — Database
- [ ] RDS PostgreSQL, `db.t4g.micro`, single-AZ, gp3, `storageEncrypted: true`.
- [ ] Generated master credentials stored in **Secrets Manager**.
- [ ] `deletionProtection: true`, `backupRetention: 7–30 days`, `removalPolicy: RETAIN` for prod.
- [ ] Not publicly accessible beyond the two security-group rules above.

### Phase 3 — Compute (API + scraper)
- [ ] API EC2 (`t4g.micro`) + scraper EC2 (`t4g.small`), Amazon Linux 2023 (arm64).
- [ ] Instance role: `AmazonSSMManagedInstanceCore` + `secretsmanager:GetSecretValue` (scoped) + S3 (`GetObject` for API, `PutObject`/`GetObject` for scraper).
- [ ] **UserData** bootstrap on each box:
  1. install Node 20, `git`, `jq` (+ Chromium shared libs on the scraper);
  2. install and enable **Caddy**; write a `Caddyfile` that reverse-proxies the domain to the local app port with automatic HTTPS;
  3. pull DB creds + API keys from Secrets Manager → write root-owned `.env`;
  4. install a `systemd` unit for the app; `enable` it.
- [ ] Allocate an **EIP** for the scraper and associate it; add its `/32` to `db-sg`.

Example `Caddyfile` (API box):

```
api.example.com {
    reverse_proxy 127.0.0.1:4000
    # WebSocket upgrades (GraphQL subscriptions) pass through automatically.
}
```

Example `systemd` unit:

```ini
[Unit]
Description=App API
After=network.target
[Service]
Type=simple
User=ec2-user
WorkingDirectory=/opt/app/server
EnvironmentFile=/opt/app/server/.env
ExecStart=/usr/local/bin/node build/app.mjs
Restart=on-failure
[Install]
WantedBy=multi-user.target
```

### Phase 4 — DNS + TLS
- [ ] Route 53 A-records: `api.` → API instance public IP; `scraper.` → scraper EIP.
- [ ] TLS is automatic via Caddy/Let's Encrypt on first request — **no ACM certificate needed** (ACM is only required when fronting with an ALB or CloudFront).

### Phase 5 — Secrets + auth
- [ ] Secrets Manager entries: `db-credentials`, `api-key` (+ optional per-client keys).
- [ ] Create **2 Cognito user pools** (dev + prod). Wire pool IDs/client IDs into `HostingConfig`; the app reads them from its `.env`.

### Phase 6 — CI/CD (GitHub → OIDC → SSM)
- [ ] Add a GitHub **OIDC identity provider** + an IAM role trusting `repo:<owner>/<repo>:ref:refs/heads/main`, with permission to `ssm:SendCommand` to the tagged instances.
- [ ] Add `.github/workflows/deploy.yml`:

```yaml
name: deploy
on:
  push:
    branches: [main]
permissions:
  id-token: write   # required for OIDC
  contents: read
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::<ACCOUNT_ID>:role/github-deployer
          aws-region: us-east-1
      - name: Build
        run: npm ci && npm run build
      - name: Ship + restart via SSM
        run: |
          aws ssm send-command \
            --targets "Key=tag:Role,Values=app-api" \
            --document-name "AWS-RunShellScript" \
            --parameters 'commands=["cd /opt/app/server","git pull","npm ci --omit=dev","npm run build","sudo systemctl restart app"]'
```

> Prefer pushing an artifact (rsync/S3) over `git pull` on the box if the instance should
> not hold repo credentials. The reference implementation reuses its existing
> `deploy-server.sh` logic inside this workflow.

### Phase 7 — Backups + observability (optional hardening)
- [ ] Nightly `pg_dump` → S3 lifecycle bucket (belt-and-suspenders on top of RDS backups).
- [ ] CloudWatch agent for CPU/mem/disk alarms; ship `journald` logs to CloudWatch.
- [ ] Budget alarm (AWS Budgets) at your target monthly ceiling.

---

## 5. CDK stack layout (generic)

Mirror the reference implementation's construct decomposition so stacks stay small and
portable:

```
infra/
├── bin/infra.ts                 # wires config → stacks (per-account entrypoint)
├── lib/config/hosting-config.ts # the HostingConfig object (§3)
├── lib/stacks/
│   ├── network-stack.ts         # VPC + subnets + security groups
│   ├── data-stack.ts            # RDS + Secrets Manager
│   ├── app-stack.ts             # API EC2 + Caddy userData + DNS
│   └── worker-stack.ts          # scraper EC2 + EIP + S3 + cross-stack DB ingress
└── lib/constructs/              # reusable: Vpc, Database, Server, DnsRecord, Bucket
```

Cross-stack wiring to preserve a one-directional dependency (worker → data): pass the DB
secret + DB security-group ID into the worker stack, and add the RDS ingress rule **from
within the worker stack** (using a low-level `CfnSecurityGroupIngress`) so the data stack
never depends on the worker's EIP.

---

## 6. Options overview (cheapest → most expensive)

| Option | Shape | ~$/mo | Effort | When to choose |
| --- | --- | --- | --- | --- |
| **D — Lightsail** | 1 VPS, on-box Postgres, bundled bandwidth | **~24** | Medium | Absolute cheapest; hobby/solo; you accept manual DB backups. |
| **C — Single EC2** | API + scraper + Postgres on one `t4g.medium` | **~34** | Medium | Cheapest *within* the CDK/VPC model; low traffic. |
| **B — No-ALB + RDS** ⭐ | This blueprint | **~47** | Low | **Default.** Cheapest that keeps managed DB + full functionality. |
| **A — Consolidate** | 1 env but keep per-service ALBs + RDS | **~107** | Trivial | You want managed load balancing/health checks with minimal change. |
| **Multi-env (current baseline)** | dev + staging + prod, each with ALB + RDS | **~330** | — | Teams needing isolated staging/QA; pre-Otto baseline. |
| **HA / Production-grade** | Multi-AZ RDS, ≥2 app instances behind ALB, autoscaling | **~250–500+** | High | Revenue-critical, higher traffic, uptime SLOs. |

---

## 7. Cheaper options (trade robustness for cost)

### Option C — Single EC2 box (~$34/mo)
Run the API, the scraper, **and** Postgres (as a container or `systemd` service) on one
`t4g.medium` (4 GB). Caddy fronts both `api.` and `scraper.` domains.
- **Saves:** the second EC2 + RDS (~$14/mo) and one public IPv4.
- **Costs you:** self-managed Postgres backups (`pg_dump → S3` cron), resource contention
  during scrape runs (Chromium is memory-hungry), and a single point of failure.
- **Good for:** low-traffic apps maintained by one person where the data can be re-derived.

### Option D — AWS Lightsail (~$24/mo)
A fixed-price VPS ($24 = 4 GB / 2 vCPU / 80 GB SSD / 4 TB transfer) with a free static IP
and bundled bandwidth; run everything on it with on-box Postgres.
- **Saves:** the most; predictable flat bill; bandwidth included (no surprise egress).
- **Costs you:** you leave the CDK/VPC model (Lightsail is a separate console/API), manual
  DB backups, and less granular IAM/networking.
- **Good for:** the simplest possible always-on host when you don't need VPC-level control.

> **Common cheaper-tier lever:** put the whole thing on a schedule. If the workload is not
> 24/7 (e.g. an internal tool), stop the instance overnight/weekends to cut compute cost
> by 50–70%.

---

## 8. More expensive options (buy robustness)

### Option A — Consolidate but keep ALBs + RDS (~$107/mo)
Deploy a single environment, but front each service with an Application Load Balancer and
keep managed RDS.
- **Buys you:** managed TLS (ACM), health checks, painless horizontal scaling later,
  and blue/green target-group swaps.
- **Costs:** ~2× ALB @ $18–25/mo. Choose this if you value managed ingress over the ~$40/mo.

### Multi-environment (dev + staging + prod) (~$330/mo)
Full isolation: separate VPCs, databases, and load balancers per environment.
- **Buys you:** a real staging/QA environment that mirrors prod; safe migration rehearsal.
- **Costs:** roughly the per-env cost × number of environments. Mitigate by making non-prod
  environments **ephemeral** (spin up on demand, destroy nightly).

### HA / production-grade (~$250–500+/mo)
- **Multi-AZ RDS** (roughly 2× the DB cost) for automatic failover.
- **≥2 app instances** in an Auto Scaling Group behind an ALB across AZs.
- **Managed-deploy layer** (Elastic Beanstalk / CodeDeploy / ECS Fargate) for rolling,
  health-checked deploys with automatic rollback.
- **CloudFront** in front of the API/web for global caching and DDoS posture.
- **Buys you:** uptime SLOs, zero-downtime deploys, horizontal scale, resilience to an AZ
  outage. **Costs:** materially more compute + data transfer; justified only past real
  traffic/revenue.

---

## 9. Migrating to a new AWS account (checklist)

1. **Bootstrap:** `cdk bootstrap aws://<NEW_ACCOUNT>/<REGION>`.
2. **DNS:** create the Route 53 hosted zone; update the domain's registrar NS records.
3. **Config:** fill in a new `HostingConfig` (account, region, domain, sizing, Cognito).
4. **Cognito:** create the 2 user pools in the new account; copy IDs into config. (User
   *data* does not migrate automatically — export/import users if needed.)
5. **Deploy IaC:** `cdk deploy` the network → data → app → worker stacks in order.
6. **Seed secrets:** confirm Secrets Manager entries populated; rotate any placeholder keys.
7. **Data:** restore the database from a `pg_dump`/snapshot taken in the old account.
8. **CI/CD:** register the GitHub OIDC provider + deployer role in the new account; update
   the workflow's `role-to-assume` ARN.
9. **Cutover:** deploy app code, verify health endpoints, then flip DNS.
10. **Decommission:** after a stability window, tear down the old account's stacks.

---

## 10. Reference — us-east-1 on-demand list prices

| Service | Unit | ≈ $/mo |
| --- | --- | --- |
| EC2 `t4g.micro` (1 GB, ARM) | $0.0084/hr | 6.13 |
| EC2 `t4g.small` (2 GB, ARM) | $0.0168/hr | 12.26 |
| EC2 `t4g.medium` (4 GB, ARM) | $0.0336/hr | 24.53 |
| EC2 `t3.micro` (1 GB, x86) | $0.0104/hr | 7.59 |
| RDS `db.t4g.micro` (Postgres) | $0.016/hr | 11.68 |
| RDS `db.t3.micro` (Postgres) | $0.018/hr | 13.14 |
| Application Load Balancer | $0.0225/hr + LCU + IPs | ~18–25 |
| NAT Gateway (avoided here) | $0.045/hr + data | 32.85 |
| Public IPv4 address | $0.005/hr | 3.65 |
| EBS gp3 storage | $0.08 / GB-mo | per GB |
| RDS gp3 storage | $0.115 / GB-mo | per GB |
| Secrets Manager | per secret | 0.40 |
| Route 53 hosted zone | per zone | 0.50 |
| Cognito (Essentials) | ≤ 50k MAU | 0.00 |
| Lightsail VPS (4 GB) | flat | 24.00 |

*730 hrs/mo. List prices for us-east-1; exclude data transfer, snapshots, taxes, and
support; Reserved/Savings-Plan discounts not applied. Verify against the AWS Pricing
Calculator before committing — AWS prices change.*

---

## 11. Summary

- **Default to Option B** (~$47/mo): one live environment, no ALB (Caddy TLS on the box),
  one managed Postgres shared by app + scraper, Graviton compute, 2 Cognito pools, CI/CD
  via GitHub OIDC + SSM.
- **Go cheaper** (C/D, ~$24–34/mo) only if you accept self-managed database backups and a
  single point of failure.
- **Go more expensive** (A / multi-env / HA) when you need managed ingress, an isolated
  staging environment, or high-availability SLOs.
- **Everything is parameterized** — moving to a new AWS account is a config change plus
  `cdk deploy`, not a rewrite.
