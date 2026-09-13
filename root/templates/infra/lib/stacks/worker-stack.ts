import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import { Construct } from 'constructs';
import { type HostingConfig } from '../config/hosting-config';
import { WorkerServer } from '../constructs/worker-server';

export interface WorkerStackProps extends cdk.StackProps {
  config: HostingConfig;
  vpc: ec2.IVpc;
  workerSecurityGroup: ec2.ISecurityGroup;
  dbSecurityGroup: ec2.ISecurityGroup;
  dbSecret: secretsmanager.ISecret;
  apiKeySecret: secretsmanager.ISecret;
  scrapedDataBucket: s3.IBucket;
}

/** Worker/scraper compute + its DNS/TLS + DB ingress. Depends on network + data. */
export class WorkerStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: WorkerStackProps) {
    super(scope, id, props);

    const hostedZone = route53.HostedZone.fromLookup(this, 'HostedZone', {
      domainName: props.config.hostedZoneDomain,
    });

    new WorkerServer(this, 'WorkerServer', {
      config: props.config,
      vpc: props.vpc,
      securityGroup: props.workerSecurityGroup,
      dbSecurityGroup: props.dbSecurityGroup,
      dbSecret: props.dbSecret,
      apiKeySecret: props.apiKeySecret,
      scrapedDataBucket: props.scrapedDataBucket,
      hostedZone,
    });
  }
}
