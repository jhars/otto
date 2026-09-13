---
name: DVRC Security and Deployment
overview: Add JWT-based authentication with bcrypt-hashed passwords (1 admin + 5 user accounts) to the DVRC server, harden the Express/Apollo server with security middleware, deploy the server to AWS via CDK (VPC + RDS + EC2 + ALB), and deploy the web frontend via EAS Hosting.
todos:
  - id: auth-model
    content: Create User model, migration, and seed script (1 admin + 5 users with random passwords)
    status: completed
  - id: git-branch
    content: Create feature/auth-and-deploy branch off main before any code changes
    status: completed
  - id: auth-graphql
    content: Create auth GraphQL module (login mutation, me query) with bcrypt + JWT
    status: completed
  - id: auth-middleware
    content: Create auth middleware and gate all existing resolvers behind JWT verification
    status: completed
  - id: server-hardening
    content: Add helmet, rate limiting, CORS allowlist, health check endpoint, disable introspection in prod, remove exec endpoint
    status: completed
  - id: webapp-auth
    content: Add login screen, Apollo auth link, protected routes, and logout to dvrc-ai-01-admin
    status: completed
  - id: cdk-infra
    content: Create infra/ CDK project with VPC, RDS, EC2+systemd, ALB, and Secrets Manager constructs
    status: completed
  - id: deploy-script
    content: Create deploy.sh script (build locally, scp to EC2, install deps, migrate, restart service)
    status: completed
  - id: eas-deploy
    content: Configure eas.json for dvrc-ai-01-admin and deploy to EAS Hosting
    status: completed
isProject: false
---

# DVRC Security Implementation and AWS Deployment

## Pre-Step: Git Branch

Before any code changes, create a `feature/auth-and-deploy` branch off `main`. All work happens on this branch so `main` remains untouched and functional.

## Current State

- **Server** ([server/dvrc-ai-01-api/src/app.mts](server/dvrc-ai-01-api/src/app.mts)): Express + Apollo Server 4 + Sequelize + PostgreSQL. Zero authentication, wide-open CORS, no security middleware.
- **Web Frontend** ([webApps/dvrc-ai-01-admin/](webApps/dvrc-ai-01-admin/)): Expo web app (Financial Analyzer) running on port 2999. No auth gates.
- **Infrastructure**: No Docker, no AWS config, no deployment automation.

## Reference: LaxFan Pattern

The LaxFan app at `/Users/newmac/dev/laxapp/LaxFan-Platform/infra/` provides a proven CDK template with VPC, RDS, EC2 + systemd, ALB, Secrets Manager, and a deploy script (local `tsc` then `scp` to EC2). We will adapt this pattern for DVRC, simplified since we skip Cognito and custom domain for now.

---

## Phase 1: Authentication System (Server)

### 1a. New `User` Sequelize Model

Add to [server/dvrc-ai-01-api/src/models/](server/dvrc-ai-01-api/src/models/):

- Fields: `id` (UUID), `username` (unique string), `passwordHash` (string), `role` (enum: `admin` | `user`), `createdAt`, `updatedAt`
- Register in `models/index.mts`

### 1b. New Dependencies

Add to [server/dvrc-ai-01-api/package.json](server/dvrc-ai-01-api/package.json):

- `bcrypt` - password hashing (+ `@types/bcrypt` dev dep)
- `jsonwebtoken` - JWT signing/verification (+ `@types/jsonwebtoken` dev dep)

### 1c. Auth GraphQL Module

Create `server/dvrc-ai-01-api/src/graphql/auth/`:

- **typeDefs**: `login(username, password)` mutation returning `{ token, user }`, `me` query returning current user
- **resolvers**: bcrypt-compare password, sign JWT with `JWT_SECRET` env var, 24h expiry

### 1d. Auth Middleware

Create `server/dvrc-ai-01-api/src/middleware/auth.mts`:

- Extract `Authorization: Bearer <token>` from request headers
- Verify JWT, attach `user` (id, username, role) to Apollo context
- All existing resolvers gated behind auth check (throw `UNAUTHENTICATED` if no valid user in context)
- The `login` mutation is the only unauthenticated operation

### 1e. Seed Script

Create `server/dvrc-ai-01-api/scripts/seed-users.mts`:

- Generates 1 admin account (`dvrc-admin`) + 5 regular user accounts (`dvrc-user-1` through `dvrc-user-5`)
- Each gets a cryptographically random 16-character password
- Passwords are bcrypt-hashed before insertion
- Prints a credentials table to stdout so you can copy/distribute the passwords
- Idempotent: skips users that already exist

### 1f. Database Migration

Add migration `XXXXXX-create-users.js` under [server/dvrc-ai-01-api/database/migrations/](server/dvrc-ai-01-api/database/migrations/) creating the `Users` table.

---

## Phase 2: Server Security Hardening

### 2a. New Dependencies

Add to [server/dvrc-ai-01-api/package.json](server/dvrc-ai-01-api/package.json):

- `helmet` - sets secure HTTP headers (X-Frame-Options, CSP, HSTS, etc.)
- `express-rate-limit` - rate limiting to prevent brute force

### 2b. Harden `app.mts`

Modify [server/dvrc-ai-01-api/src/app.mts](server/dvrc-ai-01-api/src/app.mts):

- `**helmet()`** middleware before all routes
- **Rate limiting**: 100 requests per 15-minute window per IP globally; stricter limit on login (5 attempts per 15 min per IP)
- **CORS origin allowlist**: In production, restrict to the EAS Hosting domain and the ALB URL (via `ALLOWED_ORIGINS` env var); in dev, allow `localhost`
- **Disable GraphQL introspection** when `NODE_ENV === 'production'`
- **Health check endpoint**: `GET /.well-known/apollo/server-health` returning `{ status: 'pass' }` (used by ALB)
- **Remove the `exec('open ...')` endpoint** (`/api/open-file/:documentId`) -- this executes shell commands and is a security hole; it only works locally anyway

### 2c. Environment Variables

Add to [.env.example](.env.example):

- `JWT_SECRET` - secret for signing JWTs (generated randomly for production)
- `NODE_ENV` - `development` / `production`
- `ALLOWED_ORIGINS` - comma-separated list of allowed CORS origins

---

## Phase 3: Web Frontend Auth Integration

### 3a. Login Screen

Add a login page to [webApps/dvrc-ai-01-admin/](webApps/dvrc-ai-01-admin/):

- Username + password form
- Calls the `login` GraphQL mutation
- Stores JWT in memory (and optionally `localStorage` for persistence)
- Redirects to the main dashboard on success

### 3b. Apollo Client Auth

Modify the Apollo Client setup in the webApp:

- Add an `authLink` that attaches `Authorization: Bearer <token>` header to every request
- Handle 401/UNAUTHENTICATED errors by redirecting to login
- Add a logout mechanism (clear token, redirect to login)

### 3c. Protected Routes

Wrap the existing navigation/sidebar in an auth guard that checks for a valid token before rendering.

---

## Phase 4: AWS Infrastructure (CDK)

Adapted from the LaxFan CDK pattern at `/Users/newmac/dev/laxapp/LaxFan-Platform/infra/`.

### 4a. CDK Project Setup

Create `infra/` directory at the project root with:

- `package.json` with `aws-cdk-lib`, `constructs`
- `tsconfig.json`
- `cdk.json`

### 4b. CDK Constructs (single production environment)

- `**infra/lib/constructs/dvrc-vpc.ts`** - VPC with public subnet, 3 security groups (ALB, EC2, RDS) with least-privilege: ALB allows 80 inbound, EC2 allows 4000 from ALB only, RDS allows 5432 from EC2 only. SSH access configurable.
- `**infra/lib/constructs/dvrc-database.ts`** - RDS PostgreSQL 15, credentials in Secrets Manager, GP3 storage, auto minor version upgrade, encryption enabled.
- `**infra/lib/constructs/dvrc-server.ts`** - EC2 Amazon Linux 2023, Node 22 via nvm, systemd service (`dvrcapi.service`), `.env` populated from Secrets Manager (DB creds + JWT_SECRET). IAM role with SSM + Secrets Manager read. New SSH key pair created for DVRC.
- `**infra/lib/constructs/dvrc-load-balancer.ts`** - ALB, HTTP listener forwarding to EC2:4000 target group with health check on `/.well-known/apollo/server-health`. (HTTPS added when custom domain is configured.)
- `**infra/lib/stacks/dvrc-prod-stack.ts**` - Single production stack orchestrating all constructs. Hardcoded prod config (t3.micro EC2/RDS, encrypted storage, deletion protection).

### 4c. Secrets Manager

CDK will create two secrets:

- `dvrc/prod/db-credentials` - auto-generated by RDS
- `dvrc/prod/jwt-secret` - auto-generated 64-char random string for JWT signing

The EC2 user data script reads these at boot and writes them to `/opt/dvrc/server/.env`.

---

## Phase 5: Deploy Script + EAS Hosting

### 5a. Server Deploy Script

Create `scripts/deploy.sh` (modeled on LaxFan's `deploy-staging.sh`):

1. Build TypeScript locally (`tsc`)
2. `scp` the `build/` directory + `package.json` + `package-lock.json` to EC2
3. SSH into EC2: `npm install --omit=dev`, `npx sequelize-cli db:migrate`, `sudo systemctl restart dvrcapi`
4. Run the user seed script on first deploy

### 5b. WebApp Deployment via EAS

- Configure `eas.json` in [webApps/dvrc-ai-01-admin/](webApps/dvrc-ai-01-admin/) with a production profile
- Set `EXPO_PUBLIC_API_URL` environment variable to the ALB's public DNS URL
- Deploy flow: `expo export --platform web` then `eas deploy`

---

## Architecture Diagram

```mermaid
graph TD
    subgraph aws [AWS Cloud]
        ALB["ALB (HTTP)"]
        subgraph vpc [VPC]
            EC2["EC2 t3.micro<br/>Node.js + Express + Apollo"]
            RDS["RDS PostgreSQL 15<br/>t3.micro"]
        end
        SM["Secrets Manager<br/>DB creds + JWT secret"]
    end

    subgraph eas [EAS Hosting]
        WebApp["dvrc-ai-01-admin<br/>Expo Web Export"]
    end

    User["Browser User"] -->|HTTPS| WebApp
    WebApp -->|"GraphQL + JWT Bearer"| ALB
    ALB -->|HTTP :4000| EC2
    EC2 -->|"SQL :5432"| RDS
    EC2 -.->|"Read secrets at boot"| SM
```



## Security Summary

- **Authentication**: bcrypt-hashed passwords + JWT tokens (24h expiry)
- **Authorization**: Role-based (admin vs user), all resolvers require valid JWT
- **Transport**: HTTPS on EAS Hosting; HTTP on ALB for now (HTTPS when domain added)
- **Server hardening**: helmet (security headers), rate limiting (global + login-specific), restrictive CORS, introspection disabled in production
- **Infrastructure**: Security groups enforce least-privilege networking (ALB -> EC2 -> RDS only), Secrets Manager for credentials, dedicated SSH key pair for DVRC EC2 access
- **Dangerous endpoints removed**: The `exec('open ...')` endpoint in `app.mts` is a shell injection risk and will be removed

