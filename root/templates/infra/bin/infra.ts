#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { exampleConfig } from '../lib/config/hosting-config';
import { NetworkStack } from '../lib/stacks/network-stack';
import { DataStack } from '../lib/stacks/data-stack';
import { AppStack } from '../lib/stacks/app-stack';
import { WorkerStack } from '../lib/stacks/worker-stack';
import { CicdStack } from '../lib/stacks/cicd-stack';

// ─────────────────────────────────────────────────────────────────────────
// Option B blueprint — see docs/OTTO_HOSTING_INFRASTRUCTURE_GUIDE.md.
// Fill in the placeholders in lib/config/hosting-config.ts (or swap
// `exampleConfig()` for your own config) before synth/deploy.
// ─────────────────────────────────────────────────────────────────────────
const app = new cdk.App();
const config = exampleConfig();

const env: cdk.Environment = { account: config.account, region: config.region };
const p = config.projectName;

const network = new NetworkStack(app, `${p}-network`, { env, config });

const data = new DataStack(app, `${p}-data`, {
  env,
  config,
  vpc: network.vpc,
  dbSecurityGroup: network.dbSg,
});

// The app/worker stacks resolve the Route 53 hosted zone at synth time, so
// they are only instantiated once a REAL domain is configured — otherwise the
// placeholder would fail synth and block the domain-independent stacks.
// Likewise cicd is only created once a real GitHub repo is set.
const domainReady =
  !!config.hostedZoneDomain && config.hostedZoneDomain !== 'example.com';
const gitHubReady =
  !!config.gitHub.owner && config.gitHub.owner !== 'PLACEHOLDER_OWNER';

if (domainReady) {
  // Cross-stack references (vpc, secrets, bucket) already enforce ordering.
  new AppStack(app, `${p}-app`, {
    env,
    config,
    vpc: network.vpc,
    appSecurityGroup: network.appSg,
    dbSecret: data.dbSecret,
    apiKeySecret: data.apiKeySecret,
    scrapedDataBucket: data.scrapedDataBucket,
  });

  new WorkerStack(app, `${p}-worker`, {
    env,
    config,
    vpc: network.vpc,
    workerSecurityGroup: network.workerSg,
    dbSecurityGroup: network.dbSg,
    dbSecret: data.dbSecret,
    apiKeySecret: data.apiKeySecret,
    scrapedDataBucket: data.scrapedDataBucket,
  });
} else {
  console.warn(
    '[infra] Skipping app/worker stacks: set a real domain in hosting-config.ts (hostedZoneDomain/apiDomain/scraperDomain).',
  );
}

if (gitHubReady) {
  // If the account already has a GitHub OIDC provider, pass existingProviderArn.
  new CicdStack(app, `${p}-cicd`, { env, config });
} else {
  console.warn(
    '[infra] Skipping cicd stack: set gitHub.owner/repo in hosting-config.ts.',
  );
}

app.synth();
