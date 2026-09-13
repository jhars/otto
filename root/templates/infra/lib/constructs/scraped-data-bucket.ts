import * as cdk from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';
import { type HostingConfig } from '../config/hosting-config';

export interface ScrapedDataBucketProps {
  config: HostingConfig;
}

/**
 * S3 bucket for the worker→API handoff. The worker writes raw JSON
 * (`PutObject`); the API only reads it (`GetObject`). Never public.
 */
export class ScrapedDataBucket extends Construct {
  public readonly bucket: s3.Bucket;

  constructor(scope: Construct, id: string, props: ScrapedDataBucketProps) {
    super(scope, id);

    const isProdLike = props.config.dbDeletionProtection;

    this.bucket = new s3.Bucket(this, 'Bucket', {
      bucketName: props.config.scrapedDataBucketName,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      versioned: false,
      removalPolicy: isProdLike ? cdk.RemovalPolicy.RETAIN : cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: !isProdLike,
      lifecycleRules: [{ expiration: cdk.Duration.days(90) }],
    });
  }
}
