import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as rds from 'aws-cdk-lib/aws-rds';

/**
 * The ONLY thing that changes per AWS account. No ARNs, account IDs, or
 * domains are hard-coded anywhere else in this blueprint — deploying into a
 * new account is: edit this object, then `cdk deploy --all`.
 *
 * See docs/OTTO_HOSTING_INFRASTRUCTURE_GUIDE.md §3.
 */
export interface CognitoPoolRef {
  /** Cognito User Pool ID, e.g. "us-east-1_XXXXXXXXX". */
  userPoolId: string;
  /** App client ID for that pool. */
  clientId: string;
}

export interface HostingConfig {
  /** Short, DNS-safe project name used as a stack-name prefix. */
  projectName: string;

  /** Target AWS account ID. */
  account: string;
  /** Target region, e.g. "us-east-1". */
  region: string;

  /** Existing Route 53 public hosted zone apex, e.g. "example.com". */
  hostedZoneDomain: string;
  /** Public host for the API, e.g. "api.example.com". */
  apiDomain: string;
  /** Public host for the scraper/worker, e.g. "scraper.example.com". */
  scraperDomain: string;

  /** Local port the API process listens on (Caddy proxies 443 → here). */
  appPort: number;
  /** Local port the worker/scraper process listens on. */
  workerPort: number;

  /** Compute sizing. Prefer Graviton (T4G) — ~20% cheaper than T3. */
  apiInstanceType: ec2.InstanceType;
  workerInstanceType: ec2.InstanceType;
  apiVolumeGb: number;
  workerVolumeGb: number;

  /** Database sizing. */
  dbInstanceType: ec2.InstanceType;
  dbAllocatedStorageGb: number;
  dbMaxAllocatedStorageGb: number;
  /** Storage type. GP2 stays inside the 12-month RDS free tier; GP3 is cheaper at scale. Defaults to GP2. */
  dbStorageType?: rds.StorageType;
  dbMultiAz: boolean;
  dbPostgresVersion: rds.PostgresEngineVersion;
  dbBackupRetentionDays: number;
  dbDeletionProtection: boolean;

  /** Globally-unique S3 bucket name for the scraper→API JSON handoff. */
  scrapedDataBucketName: string;

  /** Two Cognito pools: one for dev/preview, one for prod. */
  cognito: { dev: CognitoPoolRef; prod: CognitoPoolRef };
  /** Which pool the deployed (prod) API authenticates against. */
  activePool: 'dev' | 'prod';

  /** Optional inbound SSH. Prefer SSM Session Manager and leave this false. */
  allowSsh: boolean;
  sshAllowedCidrs: string[];
  /** Name of an existing EC2 key pair in the region (only if allowSsh). */
  sshKeyName?: string;

  /** GitHub repo authorized to deploy via OIDC (scopes the trust policy). */
  gitHub: { owner: string; repo: string; branch: string };
}

/**
 * Example config with sensible Option-B defaults. Copy this, replace the
 * PLACEHOLDER_* values, and point `bin/infra.ts` at your copy. Kept as a
 * function so instance types are constructed lazily.
 */
export function exampleConfig(): HostingConfig {
  return {
    projectName: 'otto-app',

    account: process.env.CDK_DEFAULT_ACCOUNT ?? 'PLACEHOLDER_ACCOUNT_ID',
    region: process.env.CDK_DEFAULT_REGION ?? 'us-east-1',

    hostedZoneDomain: 'example.com',
    apiDomain: 'api.example.com',
    scraperDomain: 'scraper.example.com',

    appPort: 4000,
    workerPort: 4001,

    apiInstanceType: ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.MICRO),
    workerInstanceType: ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.SMALL),
    apiVolumeGb: 20,
    workerVolumeGb: 30,

    dbInstanceType: ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.MICRO),
    dbAllocatedStorageGb: 20,
    dbMaxAllocatedStorageGb: 100,
    // GP2 keeps the DB inside the 12-month RDS free tier (GP3 may add ~$2/mo).
    dbStorageType: rds.StorageType.GP2,
    dbMultiAz: false,
    dbPostgresVersion: rds.PostgresEngineVersion.VER_15,
    dbBackupRetentionDays: 7,
    dbDeletionProtection: true,

    scrapedDataBucketName: 'otto-app-scraped-data-PLACEHOLDER_SUFFIX',

    cognito: {
      dev: { userPoolId: 'PLACEHOLDER_DEV_POOL', clientId: 'PLACEHOLDER_DEV_CLIENT' },
      prod: { userPoolId: 'PLACEHOLDER_PROD_POOL', clientId: 'PLACEHOLDER_PROD_CLIENT' },
    },
    activePool: 'prod',

    allowSsh: false,
    sshAllowedCidrs: [],

    gitHub: { owner: 'PLACEHOLDER_OWNER', repo: 'PLACEHOLDER_REPO', branch: 'main' },
  };
}
