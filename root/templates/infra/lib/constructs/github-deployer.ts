import * as cdk from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';
import { type HostingConfig } from '../config/hosting-config';

export interface GithubDeployerProps {
  config: HostingConfig;
  /**
   * There can be only ONE OIDC provider for token.actions.githubusercontent.com
   * per AWS account. Leave unset to create it; if your account already has one,
   * pass its ARN here and this construct will reuse it instead of creating a
   * duplicate (which would fail).
   */
  existingProviderArn?: string;
}

/**
 * GitHub Actions → OIDC → IAM role. No long-lived AWS keys in GitHub. The role
 * is scoped to a single repo + branch and may only `ssm:SendCommand` to the
 * project's instances (deploys run via SSM Run Command — see deploy.yml).
 */
export class GithubDeployer extends Construct {
  public readonly role: iam.Role;

  constructor(scope: Construct, id: string, props: GithubDeployerProps) {
    super(scope, id);

    const providerArn =
      props.existingProviderArn ??
      new iam.OpenIdConnectProvider(this, 'GitHubOidc', {
        url: 'https://token.actions.githubusercontent.com',
        clientIds: ['sts.amazonaws.com'],
      }).openIdConnectProviderArn;

    const provider = iam.OpenIdConnectProvider.fromOpenIdConnectProviderArn(
      this,
      'OidcRef',
      providerArn,
    );

    const { owner, repo, branch } = props.config.gitHub;

    this.role = new iam.Role(this, 'DeployerRole', {
      roleName: `${props.config.projectName}-github-deployer`,
      assumedBy: new iam.OpenIdConnectPrincipal(provider, {
        StringEquals: {
          'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
        },
        StringLike: {
          'token.actions.githubusercontent.com:sub': `repo:${owner}/${repo}:ref:refs/heads/${branch}`,
        },
      }),
      description: `Deploy role for ${owner}/${repo}@${branch}`,
      maxSessionDuration: cdk.Duration.hours(1),
    });

    // Trigger deploys via SSM Run Command against tagged instances.
    // NOTE: scoped to the region/account; tighten with a tag condition or
    // explicit instance ARNs once instance IDs are known.
    this.role.addToPolicy(
      new iam.PolicyStatement({
        actions: ['ssm:SendCommand', 'ssm:GetCommandInvocation', 'ssm:ListCommandInvocations'],
        resources: ['*'],
      }),
    );

    new cdk.CfnOutput(this, 'DeployerRoleArn', {
      value: this.role.roleArn,
      description: 'Set this as role-to-assume in .github/workflows/deploy.yml',
    });
  }
}
