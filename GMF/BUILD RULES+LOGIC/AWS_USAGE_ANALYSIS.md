# AWS Usage Analysis — GMF Applications

> A generalized breakdown of how AWS is used across two GMF (GraphQL Mobile Framework) monorepos: **LaxFan** (fantasy lacrosse platform) and **DVRC** (financial data platform).

---

## Architecture Overview

Both applications follow the same GMF infrastructure pattern: a CDK-defined stack that provisions a VPC, an EC2-hosted Node.js GraphQL API, a managed PostgreSQL database on RDS, and a load balancer fronting the API — all defined as reusable CDK constructs.

```mermaid
graph TB
    subgraph "GMF Infrastructure Pattern (Both Apps)"
        CLIENT["Client Apps<br/>(Mobile / Web)"]
        HTTPS["HTTPS Termination Layer<br/>CloudFront (DVRC) · ACM + ALB (LaxFan)"]
        ALB["Application Load Balancer<br/>Health Checks · Port 4000"]
        EC2["EC2 Instance<br/>Amazon Linux 2023 · Node.js · systemd"]
        RDS["RDS PostgreSQL<br/>Encrypted · Automated Backups"]
        SM["Secrets Manager<br/>DB Credentials · App Secrets"]
        IAM["IAM Role<br/>SSM Core · Secrets Read"]

        CLIENT -->|"HTTPS"| HTTPS
        HTTPS -->|"HTTP :80"| ALB
        ALB -->|":4000"| EC2
        EC2 -->|":5432"| RDS
        SM -.->|"Bootstrap (UserData)"| EC2
        IAM -.->|"Assumed by"| EC2
    end

    style CLIENT fill:#4A90D9,color:#fff
    style HTTPS fill:#FF9900,color:#fff
    style ALB fill:#FF9900,color:#fff
    style EC2 fill:#FF9900,color:#fff
    style RDS fill:#FF9900,color:#fff
    style SM fill:#FF9900,color:#fff
    style IAM fill:#FF9900,color:#fff
```

---

## Client-Side Applications

### What the clients share

Across both GMF projects, the client-side applications — React Native mobile apps and Expo-based web admin tools — communicate with the server exclusively through a single GraphQL endpoint resolved from the `EXPO_PUBLIC_*` family of environment variables. In development, both fall back to `http://localhost:4000/graphql`. In production, the URL points to whichever HTTPS layer sits in front of the ALB. None of the web admin tools (`dvrc-ai-01-admin`, `stat-line-manager`) carry any AWS SDK dependencies; they use Apollo Client with optional `x-api-key` header authentication and are entirely AWS-agnostic in their code.

### Where they diverge — Authentication

The most significant difference between the two projects at the client layer is authentication. LaxFan's mobile app integrates **AWS Amplify** and **Cognito** directly: it ships `aws-amplify`, `@aws-amplify/react-native`, and `@aws-amplify/ui-react-native` as dependencies, uses Amplify's `Authenticator` component for sign-up/sign-in flows, and attaches the Cognito ID token as a `Bearer` header on every GraphQL request. It maintains per-environment Cognito User Pool and Identity Pool configurations (development, preview, production) in a typed `amplifyConfig.ts` file. DVRC, by contrast, handles authentication entirely through a self-managed JWT flow: a GraphQL `login` mutation returns a token that the client stores in `localStorage` and parses for expiration — no AWS identity provider is involved.

```mermaid
graph LR
    subgraph "LaxFan Mobile Auth Flow"
        LU[User] -->|"Sign In"| AMPL["Amplify UI<br/>Authenticator"]
        AMPL -->|"Auth"| COG["AWS Cognito<br/>User Pool"]
        COG -->|"ID Token"| APOLLO1["Apollo Client<br/>Bearer Header"]
        APOLLO1 -->|"GraphQL"| API1["Server<br/>aws-jwt-verify"]
    end

    subgraph "DVRC Client Auth Flow"
        DU[User] -->|"Credentials"| LOGIN["GraphQL<br/>login Mutation"]
        LOGIN -->|"JWT"| LS["localStorage"]
        LS -->|"Bearer Header"| APOLLO2["Apollo Client"]
        APOLLO2 -->|"GraphQL"| API2["Server<br/>jsonwebtoken"]
    end

    style COG fill:#FF9900,color:#fff
    style AMPL fill:#FF9900,color:#fff
```

### Production API Routing

```mermaid
graph LR
    subgraph "DVRC Production"
        DC[Client] -->|"HTTPS"| CF["CloudFront<br/>d2xkhlef5wcjmz.cloudfront.net"]
        CF -->|"HTTP"| DA[ALB]
    end

    subgraph "LaxFan Production"
        LC[Client] -->|"HTTPS"| R53["Route 53<br/>api.laxfanapp.com"]
        R53 --> LALB["ALB + ACM Cert"]
    end

    style CF fill:#FF9900,color:#fff
    style R53 fill:#FF9900,color:#fff
    style DA fill:#FF9900,color:#fff
    style LALB fill:#FF9900,color:#fff
```

| Concern | LaxFan | DVRC |
|---------|--------|------|
| AWS SDK in mobile client | `aws-amplify`, `@aws-amplify/react-native` | None |
| AWS SDK in web admin | None | None |
| Authentication provider | AWS Cognito (Amplify UI) | Self-managed JWT |
| Production HTTPS | Route 53 + ACM on ALB | CloudFront distribution |
| S3 / file uploads | Not in client code | Not in client code |
| API protocol | GraphQL + WebSocket subscriptions | GraphQL (HTTP only) |

---

## Server Applications

### What the servers share

Both servers are Express + Apollo Server + Sequelize applications that connect to PostgreSQL using standard environment variables (`DB_HOST`, `DB_USER`, `DB_PASSWORD`, etc.) and run on EC2 as `systemd` services. Neither server imports any `@aws-sdk/*` packages — there are no runtime calls to S3, SES, SNS, SQS, DynamoDB, Lambda, or any other AWS API from application code. File access (where it exists) uses the local filesystem. The "AWS-ness" of the server is entirely infrastructural: the EC2 UserData bootstrap script fetches secrets from Secrets Manager via the AWS CLI at boot time and writes them into a `.env` file, after which the Node.js process runs without any AWS awareness.

### Where they diverge — Token verification

LaxFan's server uses `aws-jwt-verify` to validate Cognito ID tokens, requiring `COGNITO_USER_POOL_ID` and `COGNITO_CLIENT_ID` environment variables that the CDK stack injects during EC2 provisioning. DVRC's server uses `jsonwebtoken` to verify tokens signed with a `JWT_SECRET` that it pulls from Secrets Manager at boot. Both patterns result in a decoded user context on the GraphQL resolver, but through different trust chains.

```mermaid
graph TB
    subgraph "Server Bootstrap (Both Apps)"
        BOOT["EC2 UserData Script"] -->|"aws secretsmanager<br/>get-secret-value"| SM["Secrets Manager"]
        SM -->|"DB creds, app secrets"| ENV[".env file"]
        ENV -->|"Read at startup"| NODE["Node.js Process<br/>(Express + Apollo + Sequelize)"]
        NODE -->|"Sequelize"| PG["RDS PostgreSQL"]
    end

    subgraph "LaxFan Token Verification"
        LT["Cognito ID Token"] -->|"aws-jwt-verify"| LV["Verified CognitoUser"]
    end

    subgraph "DVRC Token Verification"
        DT["Self-signed JWT"] -->|"jsonwebtoken"| DV["Verified User Payload"]
    end

    style SM fill:#FF9900,color:#fff
    style PG fill:#FF9900,color:#fff
    style BOOT fill:#FF9900,color:#fff
```

| Concern | LaxFan | DVRC |
|---------|--------|------|
| AWS SDK in server code | `aws-jwt-verify` only | None |
| Token verification | Cognito JWT (JWKS) | Self-signed JWT (shared secret) |
| Database driver | `pg` + Sequelize | `pg` + Sequelize |
| File storage | Local filesystem | Local filesystem |
| Email / push notifications | Not implemented | Not implemented |
| Deployment method | SSH/SCP to EC2 + systemd | SSH/SCP to EC2 + systemd |

---

## AWS Infrastructure Interconnectedness

Both applications define their infrastructure as a single CDK stack composed of modular constructs. The constructs chain together in a dependency graph where each layer depends on the one below it.

```mermaid
graph TB
    subgraph "CDK Stack Composition"
        CDK["CDK App<br/>(bin/app.ts)"] --> STACK["Environment Stack"]

        STACK --> VPC["VPC Construct<br/>Subnets · Security Groups"]
        STACK --> DB["Database Construct<br/>RDS PostgreSQL"]
        STACK --> SRV["Server Construct<br/>EC2 · IAM · UserData"]
        STACK --> LB["Load Balancer Construct<br/>ALB · Target Group · Health Check"]
        STACK --> EDGE["Edge Construct<br/>CloudFront (DVRC)<br/>DNS + ACM (LaxFan)"]

        VPC -->|"vpc, securityGroups"| DB
        VPC -->|"vpc, securityGroups"| SRV
        VPC -->|"vpc, securityGroups"| LB
        DB -->|"dbInstance, dbSecret"| SRV
        SRV -->|"ec2Instance"| LB
        LB -->|"alb"| EDGE
    end

    style CDK fill:#232F3E,color:#fff
    style STACK fill:#232F3E,color:#fff
    style VPC fill:#FF9900,color:#fff
    style DB fill:#FF9900,color:#fff
    style SRV fill:#FF9900,color:#fff
    style LB fill:#FF9900,color:#fff
    style EDGE fill:#FF9900,color:#fff
```

### Security group chain

Traffic is funneled through a three-tier security group model that both apps share identically:

```mermaid
graph LR
    INET["Internet"] -->|"HTTP/S<br/>80 / 443"| ALB_SG["ALB Security Group"]
    ALB_SG -->|":4000 only"| EC2_SG["EC2 Security Group"]
    EC2_SG -->|":5432 only"| RDS_SG["RDS Security Group"]

    SSH["Allowed CIDRs"] -.->|":22 (optional)"| EC2_SG

    style ALB_SG fill:#D32F2F,color:#fff
    style EC2_SG fill:#F57C00,color:#fff
    style RDS_SG fill:#388E3C,color:#fff
```

### Key infrastructure differences

```mermaid
graph TB
    subgraph "DVRC Edge Layer"
        D_CF["CloudFront Distribution"] -->|"HTTP origin"| D_ALB["ALB :80"]
        D_CF -.->|"HTTPS termination<br/>Caching disabled"| D_CF
    end

    subgraph "LaxFan Edge Layer"
        L_R53["Route 53<br/>api.laxfanapp.com"] --> L_ALB["ALB :443"]
        L_ACM["ACM Certificate"] -.->|"TLS on ALB"| L_ALB
    end

    style D_CF fill:#FF9900,color:#fff
    style L_R53 fill:#FF9900,color:#fff
    style L_ACM fill:#FF9900,color:#fff
```

| Infrastructure Concern | LaxFan | DVRC |
|------------------------|--------|------|
| Environments | dev1, dev2 (shared VPC), staging, prod | prod only |
| HTTPS strategy | ACM cert on ALB + Route 53 A record | CloudFront in front of ALB |
| Custom domain | `laxfanapp.com` (Route 53 hosted zone) | CloudFront distribution domain |
| Cognito provisioning | Pool IDs in CDK config, injected into EC2 env | N/A — no Cognito |
| NAT gateways | None (public subnets) | None (public subnets) |
| DB instance class | t3.micro (configurable per env) | t3.micro |
| CDK constructs | VPC, Database, Server, LoadBalancer, DNS | VPC, Database, Server, LoadBalancer, CDN |

---

## Full Request Flow (End-to-End)

```mermaid
sequenceDiagram
    participant U as User
    participant C as Client App
    participant AUTH as Auth Layer
    participant EDGE as HTTPS Edge
    participant ALB as ALB
    participant EC2 as EC2 (Node.js)
    participant RDS as RDS (PostgreSQL)
    participant SM as Secrets Manager

    Note over SM,EC2: Boot time only
    EC2->>SM: aws secretsmanager get-secret-value
    SM-->>EC2: DB creds, JWT/API secret
    EC2->>EC2: Write .env, start systemd service

    Note over U,RDS: Runtime
    U->>C: Open app
    C->>AUTH: Authenticate
    Note right of AUTH: Cognito (LaxFan)<br/>GraphQL mutation (DVRC)
    AUTH-->>C: Token (JWT)
    C->>EDGE: GraphQL request + Bearer token
    Note right of EDGE: CloudFront (DVRC)<br/>Route 53 → ALB (LaxFan)
    EDGE->>ALB: Forward request
    ALB->>EC2: :4000
    EC2->>EC2: Verify token
    EC2->>RDS: SQL query
    RDS-->>EC2: Result set
    EC2-->>ALB: GraphQL response
    ALB-->>EDGE: Response
    EDGE-->>C: Response
    C-->>U: Render data
```

---

---

# AWS Services Glossary

A reference of every AWS service used across both GMF applications, with a definition of the service and a description of how it is applied.

---

### Amazon VPC (Virtual Private Cloud)

**Definition:** A logically isolated virtual network within AWS where you launch resources in a defined IP address range, with full control over subnets, route tables, and network gateways.

**Application:** Both apps create a VPC with public subnets across two availability zones and zero NAT gateways. Three security groups (ALB, EC2, RDS) enforce a tiered access model where each layer can only communicate with its adjacent layer on specific ports. LaxFan adds an optional private subnet configuration for non-dev environments and provisions a shared VPC for its two development environments.

---

### Amazon EC2 (Elastic Compute Cloud)

**Definition:** Resizable virtual servers in the cloud, available in a range of instance types optimized for different workloads.

**Application:** Each app runs its GraphQL API on a single `t3.micro` EC2 instance running Amazon Linux 2023. The instance bootstraps itself via a UserData script that installs Node.js (via nvm), pulls secrets from Secrets Manager using the AWS CLI, writes a `.env` file, and registers a `systemd` service (`dvrcapi` or `laxapi`). The server process runs as `node --import=extensionless/register build/app.mjs`. Deployment is done via SSH/SCP — code is copied to `/opt/{project}/server/` and the service is restarted.

---

### Amazon RDS (Relational Database Service)

**Definition:** A managed relational database service that handles provisioning, patching, backups, and failover for engines like PostgreSQL, MySQL, and others.

**Application:** Both apps use RDS PostgreSQL 15 on `t3.micro` instances with GP3 encrypted storage, 7-day automated backup retention, and deletion protection enabled. Database credentials are auto-generated and stored in Secrets Manager. DVRC allocates 20–50 GB; LaxFan's allocation is configurable per environment. Both place the database in public subnets but restrict access to the EC2 security group on port 5432.

---

### Elastic Load Balancing — Application Load Balancer (ALB)

**Definition:** A Layer 7 (HTTP/HTTPS) load balancer that routes traffic to targets based on request content, with built-in health checking and SSL termination.

**Application:** Both apps use an internet-facing ALB that health-checks the Apollo Server endpoint (`/.well-known/apollo/server-health`) every 30 seconds and forwards traffic to the EC2 instance on port 4000. In DVRC, the ALB listens on HTTP only (HTTPS is handled by CloudFront). In LaxFan, the ALB terminates HTTPS directly using an ACM certificate and redirects HTTP to HTTPS.

---

### Amazon CloudFront

**Definition:** A global content delivery network that caches content at edge locations and can terminate HTTPS on behalf of origin servers.

**Application (DVRC only):** CloudFront sits in front of the ALB as a pure HTTPS termination layer — caching is explicitly disabled, and all HTTP methods (including POST for GraphQL mutations) are forwarded. The CloudFront distribution domain (`d2xkhlef5wcjmz.cloudfront.net`) serves as the production API URL for client applications. LaxFan does not use CloudFront, instead handling HTTPS at the ALB with ACM.

---

### AWS Certificate Manager (ACM)

**Definition:** A service for provisioning, managing, and deploying SSL/TLS certificates for use with AWS services.

**Application (LaxFan only):** An ACM certificate is provisioned with DNS validation via Route 53 and attached to the ALB's HTTPS listener. This enables the ALB to terminate TLS directly at `api.laxfanapp.com` (and corresponding subdomain variants for dev/staging) without an intermediary like CloudFront.

---

### Amazon Route 53

**Definition:** A scalable DNS web service for domain registration, DNS routing, and health checking.

**Application (LaxFan only):** A hosted zone for `laxfanapp.com` maps environment-specific subdomains (`dev1-api.laxfanapp.com`, `staging-api.laxfanapp.com`, `api.laxfanapp.com`) to ALB endpoints via A-record aliases. DVRC does not use Route 53, relying on the CloudFront-assigned domain instead.

---

### AWS Secrets Manager

**Definition:** A service for securely storing, rotating, and retrieving sensitive configuration data such as database credentials, API keys, and tokens.

**Application:** Both apps store database credentials (auto-generated by RDS) in Secrets Manager with a naming pattern of `{project}/{env}/db-credentials`. DVRC additionally stores a 64-character JWT signing secret; LaxFan stores an API key. At EC2 boot time, the UserData script retrieves these secrets using `aws secretsmanager get-secret-value` and writes them into the server's `.env` file. No application code calls the Secrets Manager API at runtime.

---

### AWS IAM (Identity and Access Management)

**Definition:** A service for managing fine-grained access to AWS resources through users, roles, and policies.

**Application:** Each EC2 instance assumes an IAM role with two permissions: the `AmazonSSMManagedInstanceCore` managed policy (enabling Systems Manager access) and read-only access to the specific Secrets Manager secrets the server needs (database credentials and application secrets). The role follows least-privilege: the server can read its own secrets but cannot write, delete, or access other AWS resources.

---

### AWS Systems Manager (SSM)

**Definition:** A management service for viewing and controlling AWS infrastructure, including secure shell access without opening SSH ports.

**Application:** The `AmazonSSMManagedInstanceCore` policy on the EC2 IAM role enables Session Manager access as a secure alternative to SSH. Both apps also configure traditional SSH key-pair access as a fallback, with security group rules limiting inbound SSH to specified CIDRs.

---

### Amazon EBS (Elastic Block Store)

**Definition:** Block-level storage volumes that attach to EC2 instances, offering persistent storage independent of instance lifecycle.

**Application:** Each EC2 instance uses a 20 GB GP3 volume with encryption enabled as its root device. This stores the operating system, Node.js runtime, application code, `.env` file, and any locally-stored data files (DVRC uses local filesystem paths for document and image access rather than S3).

---

### EC2 Security Groups

**Definition:** Stateful virtual firewalls that control inbound and outbound traffic at the instance level, evaluated before traffic reaches the resource.

**Application:** Both apps define three security groups forming an access chain: (1) the ALB security group accepts HTTP/HTTPS from the internet, (2) the EC2 security group accepts port 4000 only from the ALB security group (plus optional SSH from allowed CIDRs), and (3) the RDS security group accepts PostgreSQL connections (5432) only from the EC2 security group. The RDS security group explicitly blocks all outbound traffic.

---

### Amazon Cognito

**Definition:** A user identity service that provides sign-up, sign-in, and access control through user pools (authentication) and identity pools (authorization/federation).

**Application (LaxFan only):** Cognito User Pools handle all user authentication for the LaxFan mobile app. The client uses the Amplify SDK's `Authenticator` component for sign-in/sign-up UI, and the resulting Cognito ID token is sent as a `Bearer` header on every GraphQL request. The server verifies these tokens using `aws-jwt-verify` against the User Pool's JWKS endpoint. Three separate User Pool / Identity Pool pairs exist for development, preview (staging), and production environments. DVRC does not use Cognito.

---

### AWS Amplify

**Definition:** A set of tools and services for building full-stack applications, including client libraries for authentication, storage, and API integration, plus a CI/CD hosting platform.

**Application (LaxFan mobile only):** The LaxFan mobile client uses Amplify v6 client libraries (`aws-amplify`, `@aws-amplify/react-native`, `@aws-amplify/ui-react-native`) for Cognito authentication integration. An `amplify/` directory contains Gen1-style backend configuration (CloudFormation templates, `team-provider-info.json`). A build-time script (`generate-aws-exports.js`) assembles `aws-exports.js` from environment variables for each EAS build profile. DVRC does not use Amplify.

---

### AWS CDK (Cloud Development Kit)

**Definition:** An infrastructure-as-code framework that lets you define cloud resources using familiar programming languages, synthesizing to CloudFormation templates for deployment.

**Application:** Both apps define their entire AWS infrastructure in TypeScript using CDK v2. The code is organized into modular constructs (VPC, Database, Server, LoadBalancer, and an edge construct) composed within environment stacks. LaxFan's CDK supports multiple environment stacks (dev1, dev2, staging, prod) from a single codebase with a shared config file; DVRC defines a single production stack. Deployment is `cdk deploy {StackName}`.

---

### AWS CloudFormation

**Definition:** The underlying service that provisions and manages AWS resources from declarative templates. CDK synthesizes to CloudFormation.

**Application:** CloudFormation is not authored directly — it is generated by CDK synthesis (`cdk synth`). The resulting templates are stored in `cdk.out/` and executed by CloudFormation during `cdk deploy`. LaxFan's Amplify backend also uses CloudFormation templates (stored under `amplify/backend/`) for Cognito resource provisioning.

---

*Last updated: April 2, 2026*
