import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyRemotePublish, decideShell } from './block-remote-git-publish.js';

function publishes(command, options) {
  return classifyRemotePublish(command, options).publish;
}

test('allows local and read-only git', () => {
  const allowed = [
    'git status',
    'git status -sb',
    'git diff',
    'git log --oneline',
    'git log -S push',
    'git log --grep=push',
    'git commit -m "do not push"',
    'git commit -m "git push origin main"',
    'git add -A',
    'git fetch origin',
    'git pull',
    'git remote -v',
    'git rev-parse --abbrev-ref HEAD',
    'git stash push',
    'git stash push -m "wip"',
    'echo git push origin main',
    'rg "git push" .',
    'gh pr view 1',
    'gh pr list',
    'gh issue list',
    'git status | head',
  ];
  for (const command of allowed) {
    assert.equal(publishes(command), false, command);
  }
});

test('denies git push forms, including wrappers and other hosts', () => {
  const denied = [
    'git push',
    'git push origin main',
    'git push -u origin HEAD',
    'git push --force origin main',
    'git push --force-with-lease',
    'git push --tags',
    'git push --mirror',
    'git -C /tmp/app push origin main',
    'git -C "/tmp/my app" push origin HEAD:staging',
    'git --git-dir=/tmp/app/.git push origin main',
    'git -c http.proxy=http://127.0.0.1:9 push origin main',
    'git --no-pager push origin main',
    'sudo git push origin main',
    'sudo -u deploy git push origin main',
    'GIT_TRACE=1 git push origin main',
    'command git push',
    'git status && git push origin main',
    'git push origin main || true',
    'cd /tmp && git push',
    'git subtree push --prefix=lib origin main',
    'git send-pack origin main',
    'git -C /repo push --delete origin feature',
    'hub push origin main',
    'gh pr create --fill',
    'gh pr merge 1',
    'gh repo sync',
    'glab mr create',
    'glab mr merge 4',
    'bash -c "git push origin main"',
    "sh -c 'git push'",
    'node -e \'require("child_process").execSync("git push origin main")\'',
    'python3 -c \'import os; os.system("git push")\'',
    'echo $(git push origin main)',
    'node tools/sync-kb.js --push -m "kb: learned angular"',
    'git push origin main | cat',
  ];
  for (const command of denied) {
    assert.equal(publishes(command), true, command);
  }
});

test('denies a package script whose body pushes', () => {
  const readScript = (name) => (name === 'deploy' ? 'git push origin main' : 'vitest');
  assert.equal(publishes('npm run deploy', { readScript }), true);
  assert.equal(publishes('npm run test', { readScript }), false);
  assert.equal(publishes('pnpm run deploy', { readScript }), true);
});

test('does not follow a package script that calls itself', () => {
  const readScript = () => 'npm run deploy';
  assert.equal(publishes('npm run deploy', { readScript }), false);
});

test('allows read-only AWS and Terraform inspection', () => {
  const allowed = [
    'aws sts get-caller-identity',
    'aws --profile dev --region us-east-1 ec2 describe-instances',
    'aws s3 ls s3://example',
    'aws s3api get-object --bucket b --key k out',
    'aws logs tail /app --follow',
    'aws eks update-kubeconfig --name cluster',
    'aws configure list',
    'echo aws s3 cp file s3://bucket/key',
    'terraform plan',
    'terraform -chdir=infra plan',
    'terraform validate',
    'terraform fmt',
    'tofu plan',
    'cdk diff',
    'cdk synth',
    'eksctl get cluster',
    'pulumi preview',
  ];
  for (const command of allowed) {
    assert.equal(publishes(command), false, command);
  }
});

test('denies AWS service updates and Terraform apply or destroy', () => {
  const denied = [
    'aws s3 cp file s3://bucket/key',
    'aws s3 sync ./dist s3://bucket',
    'aws s3api put-object --bucket b --key k',
    'aws ec2 terminate-instances --instance-ids i-abc',
    'aws --profile prod ecs update-service --cluster c --service s',
    'aws cloudformation deploy --stack-name app',
    'bash -c "aws s3 rm s3://bucket/key"',
    'terraform apply',
    'terraform apply -auto-approve',
    'terraform -chdir=infra apply',
    'terraform destroy',
    'tofu apply',
    'terragrunt apply',
    'terragrunt run-all destroy',
    'cdk deploy',
    'cdk bootstrap',
    'sam deploy',
    'serverless deploy',
    'eksctl create cluster',
    'pulumi up',
    'pulumi destroy',
  ];
  for (const command of denied) {
    assert.equal(publishes(command), true, command);
  }
});

test('denies a package script that applies Terraform', () => {
  const readScript = (name) => (name === 'ship' ? 'terraform apply -auto-approve' : 'terraform plan');
  assert.equal(publishes('npm run ship', { readScript }), true);
  assert.equal(publishes('npm run plan', { readScript }), false);
});

test('classifies blocked commands', () => {
  assert.equal(classifyRemotePublish('git push origin main').commandClass, 'git-publish');
  assert.equal(classifyRemotePublish('aws s3 cp file s3://bucket/key').commandClass, 'aws-cli');
  assert.equal(classifyRemotePublish('terraform apply').commandClass, 'terraform');
  assert.equal(classifyRemotePublish('cdk deploy').commandClass, 'cdk');
  assert.equal(classifyRemotePublish('amplify push -y').commandClass, 'amplify-cli');
  assert.equal(classifyRemotePublish('git status').commandClass, null);
});

test('denies cloud-changing Amplify commands and allows local ones', () => {
  const denied = [
    'amplify push',
    'amplify push -y',
    'amplify publish',
    'amplify init',
    'amplify delete',
    'amplify remove api',
    'amplify env add dev',
    'npx ampx sandbox',
    'npx --yes @aws-amplify/backend-cli sandbox',
    'bunx ampx pipeline-deploy',
    'npm exec amplify push',
  ];
  for (const command of denied) assert.equal(publishes(command), true, command);
  const allowed = [
    'amplify status',
    'amplify env list',
    'amplify pull',
    'amplify add api',
    'npx ampx generate graphql-client-code',
    'echo amplify push',
  ];
  for (const command of allowed) assert.equal(publishes(command), false, command);
});

test('a grant covers only its classes, including compound commands', () => {
  const aws = { valid: true, classes: ['aws-cli'] };
  const amplify = { valid: true, classes: ['amplify-cli'] };
  const both = { valid: true, classes: ['aws-cli', 'git-publish'] };
  const expired = { valid: false, error: 'expired', classes: ['aws-cli'] };
  assert.equal(decideShell('aws s3 cp file s3://bucket/key', { grant: aws }).permission, 'allow');
  assert.equal(decideShell('aws s3 cp file s3://bucket/key').permission, 'deny');
  assert.equal(decideShell('aws s3 cp file s3://bucket/key', { grant: expired }).permission, 'deny');
  assert.equal(decideShell('aws s3 cp file s3://bucket/key && git push', { grant: aws }).permission, 'deny');
  assert.equal(decideShell('aws s3 cp file s3://bucket/key && git push', { grant: both }).permission, 'allow');
  assert.equal(decideShell('git push', { grant: aws }).permission, 'deny');
  assert.equal(decideShell('amplify push', { grant: aws }).permission, 'deny');
  assert.equal(decideShell('amplify push', { grant: amplify }).permission, 'allow');
  assert.equal(decideShell('aws s3 ls').permission, 'allow');
  const readScript = () => 'aws s3 cp file s3://bucket/key && git push origin main';
  assert.equal(decideShell('npm run ship', { readScript, grant: aws }).permission, 'deny');
  assert.equal(decideShell('npm run ship', { readScript, grant: both }).permission, 'allow');
});
