import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import { Construct } from 'constructs';
import { type HostingConfig } from '../config/hosting-config';
import { AppServer } from '../constructs/app-server';

export interface AppStackProps extends cdk.StackProps {
  config: HostingConfig;
  vpc: ec2.IVpc;
  appSecurityGroup: ec2.ISecurityGroup;
  dbSecret: secretsmanager.ISecret;
  apiKeySecret: secretsmanager.ISecret;
  scrapedDataBucket: s3.IBucket;
}

/** API compute + its DNS/TLS. Depends on network + data. */
export class AppStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: AppStackProps) {
    super(scope, id, props);

    const hostedZone = route53.HostedZone.fromLookup(this, 'HostedZone', {
      domainName: props.config.hostedZoneDomain,
    });

    new AppServer(this, 'AppServer', {
      config: props.config,
      vpc: props.vpc,
      securityGroup: props.appSecurityGroup,
      dbSecret: props.dbSecret,
      apiKeySecret: props.apiKeySecret,
      scrapedDataBucket: props.scrapedDataBucket,
      hostedZone,
    });
  }
}
