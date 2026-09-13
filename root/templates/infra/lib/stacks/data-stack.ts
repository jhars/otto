import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as rds from 'aws-cdk-lib/aws-rds';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import { Construct } from 'constructs';
import { type HostingConfig } from '../config/hosting-config';
import { Database } from '../constructs/database';
import { ScrapedDataBucket } from '../constructs/scraped-data-bucket';

export interface DataStackProps extends cdk.StackProps {
  config: HostingConfig;
  vpc: ec2.IVpc;
  dbSecurityGroup: ec2.ISecurityGroup;
}

/**
 * Stateful layer: the single shared PostgreSQL, the API-key secret, and the
 * scraper→API S3 bucket. Exposed for the app + worker stacks to consume.
 */
export class DataStack extends cdk.Stack {
  public readonly dbInstance: rds.DatabaseInstance;
  public readonly dbSecret: secretsmanager.ISecret;
  public readonly apiKeySecret: secretsmanager.ISecret;
  public readonly scrapedDataBucket: s3.IBucket;

  constructor(scope: Construct, id: string, props: DataStackProps) {
    super(scope, id, props);

    const database = new Database(this, 'Database', {
      config: props.config,
      vpc: props.vpc,
      securityGroup: props.dbSecurityGroup,
    });
    this.dbInstance = database.instance;
    this.dbSecret = database.instance.secret!;

    // Static API key shared by API ↔ worker (server-to-server auth). Generated
    // once and persisted across deploys.
    this.apiKeySecret = new secretsmanager.Secret(this, 'ApiKeySecret', {
      secretName: `${props.config.projectName}/api-key`,
      description: `Static API key for ${props.config.projectName}`,
      generateSecretString: {
        secretStringTemplate: JSON.stringify({}),
        generateStringKey: 'apiKey',
        excludePunctuation: true,
        passwordLength: 48,
      },
    });

    this.scrapedDataBucket = new ScrapedDataBucket(this, 'ScrapedData', {
      config: props.config,
    }).bucket;
  }
}
