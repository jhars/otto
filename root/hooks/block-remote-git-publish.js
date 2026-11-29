#!/usr/bin/env node
/**
 * Cursor beforeShellExecution hook for Otto projects.
 *
 * Denies any agent shell command that would:
 * - publish a repository to a remote git host, or
 * - change an AWS service (including cloud-changing Amplify CLI commands), or
 * - apply or destroy infrastructure with Terraform (or OpenTofu / Terragrunt).
 * The agent must print the command for the user to run in their own terminal.
 *
 * Local git, read-only AWS calls, and `terraform plan` stay allowed.
 * An unexpired `.otto/command-allow.json` grant (see command-allow.js) allows
 * a blocked command only when every blocked action in it is a granted class.
 * Stdin is the Cursor hook payload. Stdout is the hook response JSON.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { classForReason, grantCovers, readGrant } from './command-allow.js';

const WRAPPERS = new Set(['sudo', 'command', 'exec', 'nohup', 'nice', 'time', 'stdbuf', 'xargs']);
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash']);
const EVAL_BINS = new Set(['node', 'nodejs', 'python', 'python3', 'perl', 'ruby']);
const PACKAGE_BINS = new Set(['npm', 'pnpm', 'yarn', 'bun']);
const GIT_WITH_ARG = new Set(['-C', '-c', '--super-prefix', '--namespace', '--config-env']);
const TF_BINS = new Set(['terraform', 'tofu', 'terragrunt']);
const AWS_LOCAL_SERVICES = new Set(['help', 'configure', 'history', 'sts']);
const AWS_FLAG_WITH_ARG = new Set([
  '--profile', '--region', '--output', '--endpoint-url', '--ca-bundle',
  '--cli-read-timeout', '--cli-connect-timeout', '--query', '--color',
  '--page-size', '--starting-token', '--max-items', '--cli-binary-format',
]);
const S3_READ = new Set(['ls', 'presign', 'help']);
const AWS_READ_EXACT = new Set([
  'start-query', 'stop-query', 'get-query-results', 'filter-log-events',
  'update-kubeconfig', 'generate-db-auth-token',
]);
const AWS_READ_PREFIX = /^(describe|list|get|head|lookup|search|filter|batch-get|scan|query|check|estimate|preview|validate|verify|decode|simulate|wait|help|detect|count|view|show|poll|tail|select)(-|$)/;

function baseName(token) {
  const name = String(token).split(/[/\\]/).pop();
  return name.replace(/\.exe$/i, '');
}

function isGitToken(token) {
  return baseName(token) === 'git';
}

function one(reason) {
  return reason ? [reason] : [];
}

function uniqueReasons(list) {
  const out = [];
  for (const item of list) {
    if (item && !out.includes(item)) out.push(item);
  }
  return out;
}

export function classifyRemotePublish(command, options = {}) {
  const empty = { publish: false, reason: null, commandClass: null, hits: [] };
  if (typeof command !== 'string' || !command.trim()) return empty;
  const reasons = uniqueReasons(shellPublishes(command, 0, {
    readScript: options.readScript,
    seenScripts: new Set(),
  }));
  const hits = reasons.map((reason) => ({ reason, commandClass: classForReason(reason) }));
  if (!hits.length) return empty;
  return { publish: true, reason: hits[0].reason, commandClass: hits[0].commandClass, hits };
}

export function decideShell(command, options = {}) {
  const result = classifyRemotePublish(command, options);
  if (!result.publish) return { permission: 'allow', granted: false, result };
  const uncovered = result.hits.filter((hit) => !grantCovers(options.grant, hit.commandClass));
  if (uncovered.length === 0) return { permission: 'allow', granted: true, result };
  const blocking = uncovered[0];
  return {
    permission: 'deny',
    granted: false,
    result: { ...result, reason: blocking.reason, commandClass: blocking.commandClass },
  };
}

function shellPublishes(command, depth, ctx) {
  if (!command || depth > 6) return [];
  const hits = [];
  for (const segment of splitShellSegments(command)) {
    hits.push(...segmentPublishes(segment, depth, ctx));
  }
  return hits;
}

function segmentPublishes(segment, depth, ctx) {
  const argv = tokenize(segment);
  const hits = publishesFrom(argv, firstCommandIndex(argv), depth, ctx);
  for (const script of extractSubstitutions(segment)) {
    hits.push(...shellPublishes(script, depth + 1, ctx));
  }
  return hits;
}

function publishesFrom(argv, index, depth, ctx) {
  if (index >= argv.length) return [];
  const token = argv[index];
  const bin = baseName(token);

  if (WRAPPERS.has(bin) || bin === 'env') {
    return publishesFrom(argv, skipWrapper(argv, index), depth, ctx);
  }
  if (isGitToken(token)) return one(gitPublishes(argv, index));
  if (bin === 'aws') return one(awsMutates(argv, index));
  if (TF_BINS.has(bin)) return one(terraformMutates(argv, index));
  if (bin === 'cdk' || bin === 'cdktf') return one(keywordMutates(argv, index, ['deploy', 'destroy', 'bootstrap']));
  if (bin === 'sam') return one(keywordMutates(argv, index, ['deploy', 'sync', 'delete']));
  if (bin === 'serverless' || bin === 'sls') return one(keywordMutates(argv, index, ['deploy', 'remove']));
  if (bin === 'eksctl') return one(eksctlMutates(argv, index));
  if (bin === 'pulumi') return one(keywordMutates(argv, index, ['up', 'destroy', 'delete']));
  if (bin === 'amplify' || bin === 'ampx') return one(amplifyMutates(argv, index));
  if (bin === 'npx' || bin === 'bunx') return npxPublishes(argv, index);
  if (bin === 'gh') return one(ghPublishes(argv, index));
  if (bin === 'hub') return one(hubPublishes(argv, index));
  if (bin === 'glab') return one(glabPublishes(argv, index));
  if (SHELLS.has(bin)) return shellDashC(argv, index, depth, ctx);
  if (bin === 'eval') {
    const script = argv[index + 1];
    if (!script) return [];
    const nested = shellPublishes(script, depth + 1, ctx);
    return uniqueReasons([...nested, ...one(textHasGitPush(script)), ...one(textHasCloudChange(script))]);
  }
  if (EVAL_BINS.has(bin)) {
    const syncKb = syncKbPublish(argv);
    if (syncKb) return [syncKb];
    return evalScript(argv, index, depth, ctx);
  }
  if (PACKAGE_BINS.has(bin)) {
    const execHits = packageExec(argv, index);
    if (execHits.length) return execHits;
    return packageScript(argv, index, depth, ctx);
  }
  return [];
}

function firstCommandIndex(argv) {
  let i = 0;
  while (i < argv.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(argv[i])) i++;
  return i;
}

function skipWrapper(argv, index) {
  const bin = baseName(argv[index]);
  let j = index + 1;
  if (bin === 'sudo') {
    while (j < argv.length && argv[j].startsWith('-')) {
      if (!argv[j].includes('=') && ['-u', '-g'].includes(argv[j])) j += 2;
      else j++;
    }
    return j;
  }
  if (bin === 'env') {
    while (j < argv.length && (argv[j].startsWith('-') || /^[A-Za-z_][A-Za-z0-9_]*=/.test(argv[j]))) {
      if (!argv[j].includes('=') && (argv[j] === '-u' || argv[j] === '--unset' || argv[j] === '-C' || argv[j] === '--chdir')) j += 2;
      else j++;
    }
    return j;
  }
  while (j < argv.length && argv[j].startsWith('-')) j++;
  return j;
}

function gitPublishes(argv, index) {
  let i = index + 1;
  while (i < argv.length) {
    const a = argv[i];
    if (a === '--') {
      i++;
      break;
    }
    if (a.startsWith('-')) {
      const name = a.split('=')[0];
      if (!a.includes('=') && GIT_WITH_ARG.has(name)) i += 2;
      else i++;
      continue;
    }
    break;
  }
  const sub = argv[i];
  if (!sub) return null;
  if (sub === 'push' || sub === 'send-pack') return `git ${sub}`;
  if (sub === 'subtree') {
    let j = i + 1;
    while (j < argv.length && argv[j].startsWith('-')) j++;
    if (argv[j] === 'push') return 'git subtree push';
  }
  return null;
}

function ghPublishes(argv, index) {
  const pos = positionals(argv, index + 1, new Set(['-R', '--repo']));
  if (pos[0] === 'pr' && (pos[1] === 'create' || pos[1] === 'merge')) return `gh pr ${pos[1]}`;
  if (pos[0] === 'repo' && pos[1] === 'sync') return 'gh repo sync';
  return null;
}

function hubPublishes(argv, index) {
  const pos = positionals(argv, index + 1, new Set());
  return pos[0] === 'push' ? 'hub push' : null;
}

function glabPublishes(argv, index) {
  const pos = positionals(argv, index + 1, new Set(['-R', '--repo']));
  if (pos[0] === 'mr' && (pos[1] === 'create' || pos[1] === 'merge')) return `glab mr ${pos[1]}`;
  return null;
}

function positionals(argv, start, flagsWithArg) {
  const pos = [];
  for (let i = start; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') {
      pos.push(...argv.slice(i + 1));
      break;
    }
    if (a.startsWith('-')) {
      if (!a.includes('=') && flagsWithArg.has(a.split('=')[0])) i++;
      continue;
    }
    pos.push(a);
  }
  return pos;
}

function shellDashC(argv, index, depth, ctx) {
  for (let i = index + 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-c' || a === '-lc' || a === '-cl') {
      const script = argv[i + 1];
      return script ? shellPublishes(script, depth + 1, ctx) : [];
    }
    if (a.startsWith('-') && a.includes('c') && a.length > 2) {
      const script = argv[i + 1];
      return script ? shellPublishes(script, depth + 1, ctx) : [];
    }
  }
  return [];
}

function evalScript(argv, index, depth, ctx) {
  for (let i = index + 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-e' || a === '--eval' || a === '-c' || a === '--command') {
      const script = argv[i + 1];
      if (!script) return [];
      const nested = shellPublishes(script, depth + 1, ctx);
      return uniqueReasons([...nested, ...one(textHasGitPush(script)), ...one(textHasCloudChange(script))]);
    }
  }
  return [];
}

function flattenText(text) {
  const flat = [];
  for (const segment of splitShellSegments(text)) {
    for (const token of tokenize(segment)) {
      const cleaned = token.replace(/[(){};,[\]]/g, ' ');
      if (cleaned === token) flat.push(token);
      else flat.push(...tokenize(cleaned));
    }
  }
  return flat;
}

function textHasGitPush(text) {
  const flat = flattenText(text);
  for (let i = 0; i < flat.length; i++) {
    if (!isGitToken(flat[i])) continue;
    const hit = gitPublishes(flat, i);
    if (hit) return hit;
  }
  return null;
}

function textHasCloudChange(text) {
  const flat = flattenText(text);
  for (let i = 0; i < flat.length; i++) {
    const bin = baseName(flat[i]);
    const hit = cloudMutates(flat, i, bin);
    if (hit) return hit;
  }
  return null;
}

function cloudMutates(argv, index, bin) {
  if (bin === 'aws') return awsMutates(argv, index);
  if (TF_BINS.has(bin)) return terraformMutates(argv, index);
  if (bin === 'cdk' || bin === 'cdktf') return keywordMutates(argv, index, ['deploy', 'destroy', 'bootstrap']);
  if (bin === 'sam') return keywordMutates(argv, index, ['deploy', 'sync', 'delete']);
  if (bin === 'serverless' || bin === 'sls') return keywordMutates(argv, index, ['deploy', 'remove']);
  if (bin === 'eksctl') return eksctlMutates(argv, index);
  if (bin === 'pulumi') return keywordMutates(argv, index, ['up', 'destroy', 'delete']);
  if (bin === 'amplify' || bin === 'ampx') return amplifyMutates(argv, index);
  return null;
}

const AMPLIFY_CLOUD = new Set(['push', 'publish', 'init', 'delete', 'remove']);
const AMPX_CLOUD = new Set(['sandbox', 'pipeline-deploy', 'delete']);
const AMPLIFY_FLAG_WITH_ARG = new Set([
  '--appId', '--app', '--env', '--envName', '--profile', '--region',
  '--categories', '--providers', '--frontend', '--codegen',
]);

function amplifyMutates(argv, index, label) {
  const shown = label || (baseName(argv[index]) === 'ampx' ? 'ampx' : 'amplify');
  const pos = positionals(argv, index + 1, AMPLIFY_FLAG_WITH_ARG);
  const sub = pos[0];
  if (!sub || sub.startsWith('-')) return null;
  if (shown === 'ampx') return AMPX_CLOUD.has(sub) ? `ampx ${sub}` : null;
  if (AMPLIFY_CLOUD.has(sub)) return `amplify ${sub}`;
  if (sub === 'env' && (pos[1] === 'add' || pos[1] === 'remove')) return `amplify env ${pos[1]}`;
  return null;
}

function npxPublishes(argv, index) {
  let j = index + 1;
  while (j < argv.length && argv[j].startsWith('-')) {
    const flag = argv[j].split('=')[0];
    if (!argv[j].includes('=') && ['-p', '--package', '-c', '--call', '--node-arg', '--node-options'].includes(flag)) {
      j += 2;
      continue;
    }
    j++;
  }
  const binToken = argv[j];
  if (!binToken) return [];
  const bin = baseName(binToken);
  if (bin === 'amplify' || binToken === '@aws-amplify/cli') return one(amplifyMutates(argv, j, 'amplify'));
  if (bin === 'ampx' || binToken === '@aws-amplify/backend-cli') return one(amplifyMutates(argv, j, 'ampx'));
  return [];
}

function packageExec(argv, index) {
  const pos = positionals(argv, index + 1, new Set(['--prefix', '-C', '--cwd', '--package']));
  if (pos[0] !== 'exec' && pos[0] !== 'dlx') return [];
  const at = argv.indexOf(pos[0], index + 1);
  if (at < 0) return [];
  return npxPublishes(argv, at);
}

function awsMutates(argv, index) {
  const pos = positionals(argv, index + 1, AWS_FLAG_WITH_ARG);
  const service = pos[0];
  const operation = pos[1];
  if (!service || AWS_LOCAL_SERVICES.has(service)) return null;
  if (service === 's3') {
    if (!operation || S3_READ.has(operation)) return null;
    return `aws s3 ${operation}`;
  }
  if (!operation || AWS_READ_EXACT.has(operation) || AWS_READ_PREFIX.test(operation)) return null;
  return `aws ${service} ${operation}`;
}

function terraformMutates(argv, index) {
  const pos = positionals(argv, index + 1, new Set(['-chdir', '--chdir']));
  const write = pos.find((token) => token === 'apply' || token === 'destroy');
  if (!write) return null;
  return `${baseName(argv[index])} ${write}`;
}

function keywordMutates(argv, index, words) {
  const pos = positionals(argv, index + 1, new Set(['-c', '--context', '-a', '--app', '--profile']));
  const write = pos.find((token) => words.includes(token));
  if (!write) return null;
  return `${baseName(argv[index])} ${write}`;
}

function eksctlMutates(argv, index) {
  const pos = positionals(argv, index + 1, new Set(['--profile', '--region', '-f', '--filename']));
  const cmd = pos[0];
  if (!cmd || ['get', 'version', 'help', 'info', 'completion'].includes(cmd)) return null;
  if (cmd === 'utils' && ['describe-stacks', 'update-kubeconfig', 'schema'].includes(pos[1])) return null;
  return `eksctl ${cmd}`;
}

function syncKbPublish(argv) {
  const mentions = argv.some((t) => /(?:^|[/\\])sync-kb(?:\.js)?$/.test(t) || t.includes('sync-kb.js'));
  const pushing = argv.some((t) => t === '--push' || t.startsWith('--push='));
  return mentions && pushing ? 'sync-kb --push' : null;
}

function packageScript(argv, index, depth, ctx) {
  if (!ctx.readScript) return [];
  const pos = positionals(argv, index + 1, new Set(['--prefix', '-C', '--cwd']));
  let name = null;
  if (pos[0] === 'run' || pos[0] === 'run-script') name = pos[1] || null;
  if (!name || ctx.seenScripts.has(name)) return [];
  const body = ctx.readScript(name);
  if (typeof body !== 'string' || !body.trim()) return [];
  ctx.seenScripts.add(name);
  const hits = shellPublishes(body, depth + 1, ctx);
  ctx.seenScripts.delete(name);
  return hits.map((hit) => `package script ${name} (${hit})`);
}

function splitShellSegments(command) {
  const parts = [];
  let cur = '';
  let quote = null;
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (quote) {
      cur += c;
      if (c === '\\' && quote === '"') {
        if (i + 1 < command.length) cur += command[++i];
        continue;
      }
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === '\'' || c === '`') {
      quote = c;
      cur += c;
      continue;
    }
    if (c === '\\') {
      cur += c;
      if (i + 1 < command.length) cur += command[++i];
      continue;
    }
    const two = command.slice(i, i + 2);
    if (two === '&&' || two === '||') {
      parts.push(cur);
      cur = '';
      i++;
      continue;
    }
    if (c === ';' || c === '\n' || c === '|' || c === '&') {
      parts.push(cur);
      cur = '';
      continue;
    }
    cur += c;
  }
  if (cur.trim()) parts.push(cur);
  return parts.map((s) => s.trim()).filter(Boolean);
}

function tokenize(segment) {
  const tokens = [];
  let cur = '';
  let quote = null;
  for (let i = 0; i < segment.length; i++) {
    const c = segment[i];
    if (quote) {
      if (c === '\\' && quote === '"') {
        if (i + 1 < segment.length) cur += segment[++i];
        continue;
      }
      if (c === quote) {
        quote = null;
        continue;
      }
      cur += c;
      continue;
    }
    if (c === '"' || c === '\'') {
      quote = c;
      continue;
    }
    if (c === '\\' && i + 1 < segment.length) {
      cur += segment[++i];
      continue;
    }
    if (/\s/.test(c)) {
      if (cur) tokens.push(cur);
      cur = '';
      continue;
    }
    cur += c;
  }
  if (cur) tokens.push(cur);
  return tokens;
}

function extractSubstitutions(segment) {
  const scripts = [];
  let quote = null;
  for (let i = 0; i < segment.length; i++) {
    const c = segment[i];
    if (quote === '\'') {
      if (c === '\'') quote = null;
      continue;
    }
    if (quote === '"') {
      if (c === '\\') {
        i++;
        continue;
      }
      if (c === '"') {
        quote = null;
        continue;
      }
    } else if (c === '"' || c === '\'') {
      quote = c;
      continue;
    }
    if (c === '`') {
      const end = segment.indexOf('`', i + 1);
      if (end > i) {
        scripts.push(segment.slice(i + 1, end));
        i = end;
      }
      continue;
    }
    if (c === '$' && segment[i + 1] === '(') {
      let depth = 1;
      let j = i + 2;
      for (; j < segment.length && depth > 0; j++) {
        if (segment[j] === '(') depth++;
        else if (segment[j] === ')') depth--;
      }
      scripts.push(segment.slice(i + 2, j - 1));
      i = j - 1;
    }
  }
  return scripts;
}

function readPackageScript(cwd, name) {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(cwd, 'package.json'), 'utf8'));
    const script = pkg.scripts?.[name];
    return typeof script === 'string' ? script : null;
  } catch {
    return null;
  }
}

function denyPayload(command, reason) {
  const shown = command.length > 500 ? `${command.slice(0, 500)}…` : command;
  const cloud = /^(terraform |tofu |terragrunt )/.test(reason) || /\((terraform |tofu |terragrunt )/.test(reason);
  const aws = !cloud && (/^(aws |amplify |ampx |cdk |cdktf |sam |serverless |sls |eksctl |pulumi )/.test(reason) || /\((aws |amplify |ampx |cdk |cdktf |sam |serverless |sls |eksctl |pulumi )/.test(reason));
  if (cloud) {
    return {
      permission: 'deny',
      user_message: 'Otto blocked a Terraform change to AWS. The agent will print the command for you to run in your terminal.',
      agent_message: `Otto blocked this shell command because it would update AWS with Terraform (${reason}). An agent in an Otto project must never do that, in any mode, even when the user explicitly asks. Do not retry, alias, or wrap it. Print the exact command for the user to run in their own terminal, one command per fenced code block, then stop. terraform plan stays allowed. Blocked command: ${shown}`,
    };
  }
  if (aws) {
    return {
      permission: 'deny',
      user_message: 'Otto blocked an AWS service update. The agent will print the command for you to run in your terminal.',
      agent_message: `Otto blocked this shell command because it would update an AWS service (${reason}). An agent in an Otto project must never do that, in any mode, even when the user explicitly asks. Do not retry, alias, or wrap it. Print the exact command for the user to run in their own terminal, one command per fenced code block, then stop. Read-only AWS calls stay allowed. Blocked command: ${shown}`,
    };
  }
  return {
    permission: 'deny',
    user_message: 'Otto blocked a remote git publish. The agent will print the command for you to run in your terminal.',
    agent_message: `Otto blocked this shell command because it would push or deploy a repository to a remote (${reason}). An agent in an Otto project must never do that, in any mode, even when the user explicitly asks — GitHub, Bitbucket, GitLab, or any other host. Do not retry, alias, or wrap this publish. Print the exact command for the user to run in their own terminal, one command per fenced code block, then stop. Blocked command: ${shown}`,
  };
}

function respond(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

async function main() {
  try {
    const raw = await readStdin();
    if (!raw.trim()) {
      respond({ permission: 'allow' });
      return;
    }
    let payload;
    try {
      payload = JSON.parse(raw);
    } catch {
      respond({ permission: 'allow' });
      return;
    }
    const command = typeof payload?.command === 'string' ? payload.command : '';
    if (!command.trim()) {
      respond({ permission: 'allow' });
      return;
    }
    const cwd = payload.cwd || payload.working_directory || process.cwd();
    const grant = readGrant(cwd);
    const decision = decideShell(command, {
      readScript: (name) => readPackageScript(cwd, name),
      grant,
    });
    if (decision.permission === 'allow') {
      if (decision.granted) {
        const reasons = decision.result.hits.map((hit) => hit.reason).join(', ');
        process.stderr.write(`otto command grant: allowing ${reasons} until ${grant.expiresAt}\n`);
      }
      respond({ permission: 'allow' });
      return;
    }
    const payloadDeny = denyPayload(command, decision.result.reason);
    if (grant && grant.valid) {
      payloadDeny.agent_message += ` A command grant is active until ${grant.expiresAt} for: ${grant.classes.join(', ')}. This command is outside that grant. Do not edit the grant file.`;
    } else if (grant && grant.error === 'expired') {
      payloadDeny.agent_message += ' The command grant in this project is expired, so it was ignored.';
    }
    respond(payloadDeny);
  } catch (err) {
    process.stderr.write(`otto git guard error: ${err && err.message ? err.message : err}\n`);
    process.exit(2);
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) main();
