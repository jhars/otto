import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import { Construct } from 'constructs';
import { type HostingConfig } from '../config/hosting-config';
import { appSystemdUnit, baseBootstrap, chromiumDeps, installCaddy } from '../user-data';

export interface WorkerServerProps {
  config: HostingConfig;
  vpc: ec2.IVpc;
  securityGroup: ec2.ISecurityGroup;
  /** The database SG — a `<eip>/32` ingress on 5432 is added here so the
   *  worker can reach the shared Postgres over its public endpoint with a
   *  stable source IP (keeps the dependency one-directional: worker → data). */
  dbSecurityGroup: ec2.ISecurityGroup;
  dbSecret: secretsmanager.ISecret;
  apiKeySecret: secretsmanager.ISecret;
  scrapedDataBucket: s3.IBucket;
  hostedZone: route53.IHostedZone;
}

/**
 * Worker/scraper host: Graviton EC2 running the Node service + Puppeteer under
 * systemd, fronted by Caddy. Writes raw JSON to S3; reads the shared DB for
 * FK lookups. Uses an Elastic IP so its DB ingress rule survives stop/start.
 */
export class WorkerServer extends Construct {
  public readonly instance: ec2.Instance;

  constructor(scope: Construct, id: string, props: WorkerServerProps) {
    super(scope, id);
    const { config } = props;
    const region = cdk.Stack.of(this).region;

    const role = new iam.Role(this, 'Role', {
      assumedBy: new iam.ServicePrincipal('ec2.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('AmazonSSMManagedInstanceCore'),
      ],
    });
    props.dbSecret.grantRead(role);
    props.apiKeySecret.grantRead(role);
    props.scrapedDataBucket.grantReadWrite(role); // worker writes scraped JSON

    const userData = ec2.UserData.forLinux();
    userData.addCommands(
      ...baseBootstrap(),
      ...chromiumDeps(),
      'mkdir -p /opt/worker/server /opt/worker/work',
      'chown -R ec2-user:ec2-user /opt/worker',
      `DB_SECRET=$(aws secretsmanager get-secret-value --region ${region} --secret-id "${props.dbSecret.secretArn}" --query SecretString --output text)`,
      'DB_HOST=$(echo "$DB_SECRET" | jq -r .host)',
      'DB_PORT=$(echo "$DB_SECRET" | jq -r .port)',
      'DB_USER=$(echo "$DB_SECRET" | jq -r .username)',
      'DB_PASS=$(echo "$DB_SECRET" | jq -r .password)',
      'DB_NAME=$(echo "$DB_SECRET" | jq -r .dbname)',
      `API_KEY_SECRET=$(aws secretsmanager get-secret-value --region ${region} --secret-id "${props.apiKeySecret.secretArn}" --query SecretString --output text)`,
      'APP_API_KEY=$(echo "$API_KEY_SECRET" | jq -r .apiKey)',
      'cat > /opt/worker/server/.env << ENVFILE',
      `PORT=${config.workerPort}`,
      'NODE_ENV=production',
      'DB_HOST=$DB_HOST',
      'DB_PORT=$DB_PORT',
      'DB_USER=$DB_USER',
      'DB_PASSWORD=$DB_PASS',
      'DB_NAME=$DB_NAME',
      'DB_DIALECT=postgres',
      'DB_SSL=true',
      'APP_API_KEY=$APP_API_KEY',
      `SCRAPED_DATA_BUCKET=${props.scrapedDataBucket.bucketName}`,
      `AWS_REGION=${region}`,
      'WORK_DIR=/opt/worker/work',
      'ENVFILE',
      'chown ec2-user:ec2-user /opt/worker/server/.env',
      ...appSystemdUnit({
        description: `${config.projectName} worker/scraper`,
        serviceName: 'worker',
        workDir: '/opt/worker/server',
      }),
      ...installCaddy(config.scraperDomain, config.workerPort),
      'echo "=== Worker bootstrap complete. Ship code to /opt/worker/server, then: systemctl start worker ==="',
    );

    this.instance = new ec2.Instance(this, 'Instance', {
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
      instanceType: config.workerInstanceType,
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
          volume: ec2.BlockDeviceVolume.ebs(config.workerVolumeGb, {
            volumeType: ec2.EbsDeviceVolumeType.GP3,
            encrypted: true,
          }),
        },
      ],
    });
    cdk.Tags.of(this.instance).add('Name', `${config.projectName}-worker`);
    cdk.Tags.of(this.instance).add('Role', 'worker'); // targeted by deploy.yml

    const eip = new ec2.CfnEIP(this, 'Eip', {
      domain: 'vpc',
      tags: [{ key: 'Name', value: `${config.projectName}-worker` }],
    });
    new ec2.CfnEIPAssociation(this, 'EipAssoc', {
      eip: eip.ref,
      instanceId: this.instance.instanceId,
    });

    // Allow the worker's stable EIP to reach the shared Postgres. Declared in
    // THIS stack (worker) so the data stack never depends on the worker's EIP.
    new ec2.CfnSecurityGroupIngress(this, 'RdsIngressFromEip', {
      groupId: props.dbSecurityGroup.securityGroupId,
      ipProtocol: 'tcp',
      fromPort: 5432,
      toPort: 5432,
      cidrIp: `${eip.ref}/32`,
      description: `${config.projectName} worker EIP`,
    });

    new route53.ARecord(this, 'ARecord', {
      zone: props.hostedZone,
      recordName: config.scraperDomain.replace(`.${config.hostedZoneDomain}`, ''),
      target: route53.RecordTarget.fromIpAddresses(eip.ref),
      ttl: cdk.Duration.minutes(5),
      comment: `${config.projectName} worker/scraper`,
    });

    new cdk.CfnOutput(this, 'WorkerPublicIp', {
      value: eip.ref,
      description: 'Worker Elastic IP (allowlisted on the DB SG)',
    });
    new cdk.CfnOutput(this, 'WorkerInstanceId', {
      value: this.instance.instanceId,
      description: 'Worker EC2 instance ID',
    });
  }
}
