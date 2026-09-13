import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as rds from 'aws-cdk-lib/aws-rds';
import { Construct } from 'constructs';
import { type HostingConfig } from '../config/hosting-config';

export interface DatabaseProps {
  config: HostingConfig;
  vpc: ec2.IVpc;
  securityGroup: ec2.ISecurityGroup;
}

/**
 * Single-AZ managed PostgreSQL — the one database shared by BOTH the API and
 * the worker/scraper. Encrypted, automated backups, deletion protection.
 * Master credentials are generated into Secrets Manager.
 */
export class Database extends Construct {
  public readonly instance: rds.DatabaseInstance;

  constructor(scope: Construct, id: string, props: DatabaseProps) {
    super(scope, id);

    const isProdLike = props.config.dbDeletionProtection;

    this.instance = new rds.DatabaseInstance(this, 'Postgres', {
      engine: rds.DatabaseInstanceEngine.postgres({ version: props.config.dbPostgresVersion }),
      instanceType: props.config.dbInstanceType,
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
      securityGroups: [props.securityGroup],
      credentials: rds.Credentials.fromGeneratedSecret('dbadmin', {
        secretName: `${props.config.projectName}/db-credentials`,
      }),
      databaseName: `${props.config.projectName.replace(/[^a-zA-Z0-9]/g, '')}db`,
      multiAz: props.config.dbMultiAz,
      allocatedStorage: props.config.dbAllocatedStorageGb,
      maxAllocatedStorage: props.config.dbMaxAllocatedStorageGb,
      storageType: props.config.dbStorageType ?? rds.StorageType.GP2,
      storageEncrypted: true,
      backupRetention: cdk.Duration.days(props.config.dbBackupRetentionDays),
      deletionProtection: props.config.dbDeletionProtection,
      removalPolicy: isProdLike ? cdk.RemovalPolicy.RETAIN : cdk.RemovalPolicy.DESTROY,
      // publicly reachable only through the two SG rules (API SG + worker EIP).
      publiclyAccessible: true,
      autoMinorVersionUpgrade: true,
      enablePerformanceInsights: isProdLike,
    });

    new cdk.CfnOutput(this, 'DbEndpoint', {
      value: this.instance.dbInstanceEndpointAddress,
      description: 'Database endpoint host',
    });
  }
}
