import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import { Construct } from 'constructs';
import { type HostingConfig } from '../config/hosting-config';
import { Network } from '../constructs/network';

export interface NetworkStackProps extends cdk.StackProps {
  config: HostingConfig;
}

/** VPC + security groups. Deploy first — every other stack references it. */
export class NetworkStack extends cdk.Stack {
  public readonly vpc: ec2.IVpc;
  public readonly appSg: ec2.ISecurityGroup;
  public readonly workerSg: ec2.ISecurityGroup;
  public readonly dbSg: ec2.ISecurityGroup;

  constructor(scope: Construct, id: string, props: NetworkStackProps) {
    super(scope, id, props);

    const net = new Network(this, 'Network', { config: props.config });
    this.vpc = net.vpc;
    this.appSg = net.appSg;
    this.workerSg = net.workerSg;
    this.dbSg = net.dbSg;
  }
}
