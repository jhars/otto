import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import { Construct } from 'constructs';
import { type HostingConfig } from '../config/hosting-config';

export interface NetworkProps {
  config: HostingConfig;
}

/**
 * VPC + security groups for the whole environment.
 *
 * - 2 public subnets across 2 AZs (RDS subnet groups require 2 AZs), 0 NAT
 *   gateways (public subnets + tight SGs are sufficient and avoid ~$33/mo/NAT).
 * - `appSg` / `workerSg`: 443 + 80 from anywhere (Caddy terminates TLS).
 * - `dbSg`: 5432 only from `appSg`. The worker reaches the DB via a separate
 *   EIP-CIDR ingress added by the worker stack (see WorkerStack).
 */
export class Network extends Construct {
  public readonly vpc: ec2.Vpc;
  public readonly appSg: ec2.SecurityGroup;
  public readonly workerSg: ec2.SecurityGroup;
  public readonly dbSg: ec2.SecurityGroup;

  constructor(scope: Construct, id: string, props: NetworkProps) {
    super(scope, id);

    this.vpc = new ec2.Vpc(this, 'Vpc', {
      maxAzs: 2,
      natGateways: 0,
      subnetConfiguration: [
        { name: 'Public', subnetType: ec2.SubnetType.PUBLIC, cidrMask: 24 },
      ],
    });

    this.appSg = new ec2.SecurityGroup(this, 'AppSg', {
      vpc: this.vpc,
      description: `${props.config.projectName} API security group`,
      allowAllOutbound: true,
    });
    this.appSg.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(443), 'HTTPS');
    this.appSg.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(80), 'HTTP (ACME + redirect)');

    this.workerSg = new ec2.SecurityGroup(this, 'WorkerSg', {
      vpc: this.vpc,
      description: `${props.config.projectName} worker/scraper security group`,
      allowAllOutbound: true,
    });
    this.workerSg.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(443), 'HTTPS');
    this.workerSg.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(80), 'HTTP (ACME + redirect)');

    this.dbSg = new ec2.SecurityGroup(this, 'DbSg', {
      vpc: this.vpc,
      description: `${props.config.projectName} database security group`,
      allowAllOutbound: false,
    });
    this.dbSg.addIngressRule(this.appSg, ec2.Port.tcp(5432), 'PostgreSQL from API');

    if (props.config.allowSsh && props.config.sshAllowedCidrs.length > 0) {
      for (const cidr of props.config.sshAllowedCidrs) {
        this.appSg.addIngressRule(ec2.Peer.ipv4(cidr), ec2.Port.tcp(22), `SSH ${cidr}`);
        this.workerSg.addIngressRule(ec2.Peer.ipv4(cidr), ec2.Port.tcp(22), `SSH ${cidr}`);
      }
    }

    cdk.Tags.of(this).add('Project', props.config.projectName);
  }
}
