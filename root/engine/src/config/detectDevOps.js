/**
 * detectDevOps.js — define a project's DevOps from what is on disk.
 *
 * DevOps here is the hosting and network infrastructure (VPC, compute, ingress,
 * DNS, managed data, the IaC that stands it up). It is not the app-to-app
 * networkArchitecture summary, and it is not a deploy.
 *
 * The scan is signature-based and read-only. It looks at `infra/`, a few
 * repo-root IaC markers, and any path recorded on `infrastructure` in
 * otto.config.json (including a folder that lives outside the project).
 */
import fs from 'fs';
import path from 'path';

const SKIP_DIRS = new Set(['node_modules', 'cdk.out', 'dist', 'coverage', '.git']);
const TEXT_EXT = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.json', '.yml', '.yaml', '.tf', '.md', '.toml', '.hcl']);
const MAX_FILE_BYTES = 200_000;
const MAX_TOTAL_BYTES = 1_500_000;
const MAX_DEPTH = 5;

const ROOT_MARKERS = ['cdk.json', 'pulumi.yaml', 'serverless.yml', 'template.yaml', 'template.yml'];

/**
 * @param {string} repoRoot
 * @param {{ extraPaths?: string[] }} [opts]
 */
export function detectDevOps(repoRoot, opts = {}) {
  const root = path.resolve(repoRoot);
  const scanDirs = [];
  const seen = new Set();
  const addDir = (abs) => {
    if (!abs) return;
    const resolved = path.resolve(abs);
    if (seen.has(resolved)) return;
    seen.add(resolved);
    scanDirs.push(resolved);
  };

  addDir(path.join(root, 'infra'));
  for (const p of declaredInfraPaths(root)) addDir(p);
  for (const p of opts.extraPaths || []) addDir(p);

  const corpus = { files: [], text: '', bytes: 0 };
  const scanned = [];
  const missing = [];

  for (const dir of scanDirs) {
    if (!fs.existsSync(dir)) {
      missing.push(dir);
      continue;
    }
    let st;
    try { st = fs.statSync(dir); } catch { missing.push(dir); continue; }
    if (!st.isDirectory()) continue;
    scanned.push(dir);
    const label = displayPath(root, dir);
    walk(dir, label, 0, corpus);
  }

  for (const name of ROOT_MARKERS) {
    const abs = path.join(root, name);
    if (!fs.existsSync(abs)) continue;
    readFileInto(abs, name, corpus);
  }

  const composeNote = [];
  const composePath = path.join(root, 'docker-compose.yml');
  const composePathYaml = path.join(root, 'docker-compose.yaml');
  if (fs.existsSync(composePath) || fs.existsSync(composePathYaml)) {
    composeNote.push('A docker-compose file is present. That is local orchestration, not a hosting definition.');
  }

  const found = analyze(corpus);
  const workflowCicd = readWorkflowDeploy(root);
  if (found.defined && workflowCicd) {
    addComponent(found.components, 'cicd', 'github-actions', 'GitHub Actions workflow deploys to AWS');
  }

  const dirs = scanned.map((d) => displayPath(root, d));
  const evidence = notableEvidence(corpus.files);

  if (!found.defined) {
    const infraListed = scanDirs.some((d) => path.basename(d) === 'infra' || displayPath(root, d) === 'infra');
    const infraExists = scanned.some((d) => displayPath(root, d) === 'infra' || path.basename(d) === 'infra');
    let note = 'No infra folder or declared infrastructure path contained a recognizable hosting definition.';
    if (infraExists && corpus.files.length === 0) {
      note = 'infra/ is present but empty.';
    } else if (infraExists) {
      note = 'infra/ is present but has no recognizable hosting definition.';
    } else if (!infraListed) {
      note = 'No infra/ folder was found.';
    }
    if (composeNote.length) note = `${note} ${composeNote.join(' ')}`;
    return {
      defined: false,
      provider: null,
      blueprint: null,
      summary: 'Hosting and network infrastructure are not defined in this project.',
      confidence: 0,
      evidence,
      components: [],
      dirs,
      note,
    };
  }

  const blueprint = found.optionB ? 'option-b' : null;
  const provider = found.aws ? 'aws' : null;
  const summary = buildSummary({ provider, blueprint, components: found.components, dirs });
  let note;
  if (!provider && found.otherProviders.length) {
    note = `Found ${found.otherProviders.join(' and ')} infrastructure. Otto's root devops target is AWS.`;
  } else if (composeNote.length) {
    note = composeNote.join(' ');
  }
  if (blueprint === 'option-b' && !note) {
    note = 'Matches Otto\'s standardized AWS blueprint: one VPC, no load balancer, Caddy on the instance, managed RDS, Graviton-class EC2.';
  }

  const confidence = blueprint
    ? 0.92
    : Math.max(0.4, Math.min(0.85, 0.35 + found.components.length * 0.08));

  return {
    defined: true,
    provider,
    ...(found.otherProviders.length ? { otherProviders: found.otherProviders } : {}),
    blueprint,
    summary,
    confidence,
    evidence,
    components: found.components,
    dirs,
    ...(note ? { note } : {}),
  };
}

function declaredInfraPaths(repoRoot) {
  const cfgPath = path.join(repoRoot, 'otto.config.json');
  if (!fs.existsSync(cfgPath)) return [];
  try {
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    const inf = cfg.infrastructure || {};
    const out = [];
    if (typeof inf.dir === 'string' && inf.dir.trim()) out.push(path.resolve(repoRoot, inf.dir));
    if (typeof inf.path === 'string' && inf.path.trim()) out.push(path.resolve(repoRoot, inf.path));
    return out;
  } catch {
    return [];
  }
}

function displayPath(repoRoot, abs) {
  const rel = path.relative(repoRoot, abs);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return abs;
  return rel.split(path.sep).join('/');
}

function walk(dir, rel, depth, bag) {
  if (depth > MAX_DEPTH || bag.bytes > MAX_TOTAL_BYTES) return;
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const entry of entries) {
    if (SKIP_DIRS.has(entry.name)) continue;
    if (entry.name.startsWith('.') && entry.name !== '.github') continue;
    const abs = path.join(dir, entry.name);
    const relPath = rel ? `${rel}/${entry.name}` : entry.name;
    let st;
    try { st = fs.lstatSync(abs); } catch { continue; }
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) {
      walk(abs, relPath, depth + 1, bag);
      continue;
    }
    if (!st.isFile()) continue;
    readFileInto(abs, relPath.split(path.sep).join('/'), bag, st.size);
  }
}

function readFileInto(abs, relPath, bag, size) {
  bag.files.push(relPath);
  const ext = path.extname(abs).toLowerCase();
  if (!TEXT_EXT.has(ext)) return;
  const bytes = size ?? safeSize(abs);
  if (bytes > MAX_FILE_BYTES || bag.bytes > MAX_TOTAL_BYTES) return;
  try {
    const chunk = fs.readFileSync(abs, 'utf8');
    bag.bytes += chunk.length;
    bag.text += `\n${chunk.toLowerCase()}`;
  } catch {
    /* unreadable file is not evidence */
  }
}

function safeSize(abs) {
  try { return fs.statSync(abs).size; } catch { return Infinity; }
}

function addComponent(components, layer, tech, note) {
  if (components.some((c) => c.layer === layer && c.tech === tech)) return;
  components.push({ layer, tech, note });
}

function analyze(corpus) {
  const text = corpus.text || '';
  const files = corpus.files || [];
  const has = (re) => files.some((f) => re.test(f));
  const components = [];

  const awsCdk = text.includes('aws-cdk-lib') || has(/(^|\/)cdk\.json$/);
  const terraform = has(/\.tf$/) || text.includes('required_providers');
  const pulumi = has(/(^|\/)pulumi\.yaml$/) || text.includes('pulumi');
  const cloudformation = text.includes('awstemplateformatversion');

  if (awsCdk) addComponent(components, 'iac', 'aws-cdk', 'AWS CDK project');
  else if (terraform) addComponent(components, 'iac', 'terraform', 'Terraform project');
  else if (pulumi) addComponent(components, 'iac', 'pulumi', 'Pulumi project');
  else if (cloudformation) addComponent(components, 'iac', 'cloudformation', 'CloudFormation template');

  if (/new\s+ec2\.vpc\b|aws_vpc\b/.test(text) || (awsCdk && has(/network\.ts$/))) {
    addComponent(components, 'network', 'vpc', 'VPC');
  }
  if (/databaseinstance|aws_db_instance|aws_rds_cluster/.test(text) || (awsCdk && has(/database\.ts$/))) {
    addComponent(components, 'database', 'rds', 'Managed relational database');
  }
  if (/new\s+ec2\.instance\b|aws_instance\b|instanceclass\.t4g/.test(text) || (awsCdk && (has(/app-server\.ts$/) || has(/worker-server\.ts$/)))) {
    addComponent(components, 'compute', 'ec2', 'EC2 compute');
  }
  if (/applicationloadbalancer|aws_lb\b|aws_alb\b/.test(text)) {
    addComponent(components, 'ingress', 'alb', 'Application load balancer');
  }
  if (/\bcaddy\b/.test(text) || has(/caddyfile$/i)) {
    addComponent(components, 'ingress', 'caddy', 'Caddy terminates TLS on the instance');
  }
  if (/route53|aws_route53|hostedzone/.test(text)) {
    addComponent(components, 'dns', 'route53', 'Route 53 DNS');
  }
  if (/secretsmanager|aws_secretsmanager/.test(text)) {
    addComponent(components, 'secrets', 'secrets-manager', 'Secrets Manager');
  }
  if (/openidconnectprovider|aws_iam_openid_connect|githuboidc/.test(text) || has(/github-deployer/)) {
    addComponent(components, 'cicd', 'github-oidc', 'GitHub Actions deploy via OIDC');
  }
  if (/new\s+s3\.bucket\b|aws_s3_bucket\b/.test(text)) {
    addComponent(components, 'storage', 's3', 'S3 bucket');
  }
  if (/cognito|aws_cognito/.test(text)) {
    addComponent(components, 'auth', 'cognito', 'Cognito user pools');
  }

  const aws = awsCdk
    || /aws-cdk-lib|amazonaws|aws_vpc|aws_instance|aws_db_instance|route53|secretsmanager/.test(text);
  const otherProviders = [];
  if (/google_compute|google-cloud|hashicorp\/google/.test(text)) otherProviders.push('gcp');
  if (/azurerm_|provider\s+"azurerm"|hashicorp\/azurerm/.test(text)) otherProviders.push('azure');

  const optionB = awsCdk
    && components.some((c) => c.tech === 'vpc')
    && components.some((c) => c.tech === 'rds')
    && components.some((c) => c.tech === 'caddy')
    && components.some((c) => c.tech === 'ec2')
    && !components.some((c) => c.tech === 'alb');

  const defined = components.some((c) => c.layer === 'iac')
    || (components.some((c) => c.layer === 'network') && components.some((c) => c.layer === 'compute' || c.layer === 'database'));

  return { components, aws, otherProviders, optionB, defined };
}

function readWorkflowDeploy(repoRoot) {
  const dir = path.join(repoRoot, '.github', 'workflows');
  if (!fs.existsSync(dir)) return false;
  let entries;
  try { entries = fs.readdirSync(dir); } catch { return false; }
  for (const name of entries) {
    if (!/\.ya?ml$/i.test(name)) continue;
    try {
      const text = fs.readFileSync(path.join(dir, name), 'utf8').toLowerCase();
      if (/cdk deploy|aws-actions|amazon web services|elasticbeanstalk|ecs deploy/.test(text)) return true;
    } catch {
      /* skip */
    }
  }
  return false;
}

function notableEvidence(files) {
  const ranked = files.filter((f) =>
    /(^|\/)(cdk\.json|hosting-config\.ts|network\.ts|database\.ts|app-server\.ts|worker-server\.ts|package\.json|pulumi\.yaml|serverless\.yml)$/.test(f)
    || /\.tf$/.test(f)
    || /template\.ya?ml$/.test(f)
  );
  const picked = (ranked.length ? ranked : files).slice(0, 12);
  return picked;
}

function buildSummary({ provider, blueprint, components, dirs }) {
  const where = dirs.length ? dirs.join(', ') : 'the project';
  const layers = components.map((c) => c.note).filter(Boolean);
  const layerText = layers.length ? layers.join(', ') : 'hosting files';
  if (provider === 'aws' && blueprint === 'option-b') {
    return `DevOps is AWS Option B, defined from ${where}: one VPC, no load balancer, Caddy on the instance, managed RDS, and EC2. Includes ${layerText}.`;
  }
  if (provider === 'aws') {
    return `DevOps is AWS, defined from ${where}. Includes ${layerText}.`;
  }
  return `Hosting files were found in ${where}. Includes ${layerText}.`;
}
