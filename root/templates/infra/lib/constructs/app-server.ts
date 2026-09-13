import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import { Construct } from 'constructs';
import { type HostingConfig } from '../config/hosting-config';
import { appSystemdUnit, baseBootstrap, installCaddy } from '../user-data';

export interface AppServerProps {
  config: HostingConfig;
  vpc: ec2.IVpc;
  securityGroup: ec2.ISecurityGroup;
  dbSecret: secretsmanager.ISecret;
  apiKeySecret: secretsmanager.ISecret;
  scrapedDataBucket: s3.IBucket;
  hostedZone: route53.IHostedZone;
}

/**
 * API host: Graviton EC2 running the Node server under systemd, fronted by
 * Caddy (auto-HTTPS). SSM-managed (no inbound SSH needed). A stable Elastic IP
 * backs the `api.` A-record. Reads (only) the scraped-data bucket.
 */
export class AppServer extends Construct {
  public readonly instance: ec2.Instance;

  constructor(scope: Construct, id: string, props: AppServerProps) {
    super(scope, id);
    const { config } = props;
    const region = cdk.Stack.of(this).region;
    const pool = config.cognito[config.activePool];

    const role = new iam.Role(this, 'Role', {
      assumedBy: new iam.ServicePrincipal('ec2.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('AmazonSSMManagedInstanceCore'),
      ],
    });
    props.dbSecret.grantRead(role);
    props.apiKeySecret.grantRead(role);
    props.scrapedDataBucket.grantRead(role); // read-only: API never writes to S3

    const userData = ec2.UserData.forLinux();
    userData.addCommands(
      ...baseBootstrap(),
      'mkdir -p /opt/app/server',
      'chown -R ec2-user:ec2-user /opt/app',
      `DB_SECRET=$(aws secretsmanager get-secret-value --region ${region} --secret-id "${props.dbSecret.secretArn}" --query SecretString --output text)`,
      'DB_HOST=$(echo "$DB_SECRET" | jq -r .host)',
      'DB_PORT=$(echo "$DB_SECRET" | jq -r .port)',
      'DB_USER=$(echo "$DB_SECRET" | jq -r .username)',
      'DB_PASS=$(echo "$DB_SECRET" | jq -r .password)',
      'DB_NAME=$(echo "$DB_SECRET" | jq -r .dbname)',
      `API_KEY_SECRET=$(aws secretsmanager get-secret-value --region ${region} --secret-id "${props.apiKeySecret.secretArn}" --query SecretString --output text)`,
      'APP_API_KEY=$(echo "$API_KEY_SECRET" | jq -r .apiKey)',
      'cat > /opt/app/server/.env << ENVFILE',
      `PORT=${config.appPort}`,
      'NODE_ENV=production',
      'DB_HOST=$DB_HOST',
      'DB_PORT=$DB_PORT',
      'DB_USER=$DB_USER',
      'DB_PASSWORD=$DB_PASS',
      'DB_NAME=$DB_NAME',
      'DB_DIALECT=postgres',
      'DB_SSL=true',
      'APP_API_KEY=$APP_API_KEY',
      `COGNITO_USER_POOL_ID=${pool.userPoolId}`,
      `COGNITO_CLIENT_ID=${pool.clientId}`,
      `SCRAPED_DATA_BUCKET=${props.scrapedDataBucket.bucketName}`,
      `AWS_REGION=${region}`,
      'ENVFILE',
      'chown ec2-user:ec2-user /opt/app/server/.env',
      ...appSystemdUnit({
        description: `${config.projectName} API`,
        serviceName: 'app',
        workDir: '/opt/app/server',
      }),
      ...installCaddy(config.apiDomain, config.appPort),
      'echo "=== API bootstrap complete. Ship code to /opt/app/server, then: systemctl start app ==="',
    );

    this.instance = new ec2.Instance(this, 'Instance', {
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
      instanceType: config.apiInstanceType,
      machineImage: ec2.MachineImage.latestAmazonLinux2023({
        cpuType: ec2.AmazonLinuxCpuType.ARM_64,
      }),
      securityGroup: props.securityGroup,
      role,
      userData,
      ...(config.sshKeyName ? { keyName: config.sshKeyName } : {}),
      blockDevices: [
        {
          deviceName: '/dev/xvda',
          volume: ec2.BlockDeviceVolume.ebs(config.apiVolumeGb, {
            volumeType: ec2.EbsDeviceVolumeType.GP3,
            encrypted: true,
          }),
        },
      ],
    });
    cdk.Tags.of(this.instance).add('Name', `${config.projectName}-api`);
    cdk.Tags.of(this.instance).add('Role', 'app-api'); // targeted by deploy.yml

    const eip = new ec2.CfnEIP(this, 'Eip', {
      domain: 'vpc',
      tags: [{ key: 'Name', value: `${config.projectName}-api` }],
    });
    new ec2.CfnEIPAssociation(this, 'EipAssoc', {
      eip: eip.ref,
      instanceId: this.instance.instanceId,
    });

    new route53.ARecord(this, 'ARecord', {
      zone: props.hostedZone,
      recordName: config.apiDomain.replace(`.${config.hostedZoneDomain}`, ''),
      target: route53.RecordTarget.fromIpAddresses(eip.ref),
      ttl: cdk.Duration.minutes(5),
      comment: `${config.projectName} API`,
    });

    new cdk.CfnOutput(this, 'ApiPublicIp', { value: eip.ref, description: 'API Elastic IP' });
    new cdk.CfnOutput(this, 'ApiInstanceId', {
      value: this.instance.instanceId,
      description: 'API EC2 instance ID',
    });
  }
}
