import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { type HostingConfig } from '../config/hosting-config';
import { GithubDeployer } from '../constructs/github-deployer';

export interface CicdStackProps extends cdk.StackProps {
  config: HostingConfig;
  /** Pass an existing GitHub OIDC provider ARN if the account already has one. */
  existingProviderArn?: string;
}

/** GitHub Actions OIDC provider + scoped deployer role (no long-lived keys). */
export class CicdStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: CicdStackProps) {
    super(scope, id, props);

    new GithubDeployer(this, 'GithubDeployer', {
      config: props.config,
      existingProviderArn: props.existingProviderArn,
    });
  }
}
