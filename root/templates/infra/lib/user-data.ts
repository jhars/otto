/**
 * Shared EC2 UserData fragments. Each returns an array of shell lines so a
 * construct can compose: baseBootstrap() + <fetch secrets> + <write .env> +
 * appSystemdUnit() + installCaddy().
 *
 * These run once at first boot (cloud-init). Actual application code is shipped
 * later by the CI/CD pipeline (see .github/workflows/deploy.yml).
 */

/** Node 20 (via nvm) + git/jq, with node/npm/npx symlinked for systemd. */
export function baseBootstrap(): string[] {
  return [
    // UserData.forLinux() already emits the #!/bin/bash shebang.
    'set -euo pipefail',
    'dnf update -y',
    'dnf install -y git jq tar',
    'export HOME=/home/ec2-user',
    'curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash',
    'export NVM_DIR="$HOME/.nvm"',
    '[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"',
    'nvm install 20',
    'nvm use 20',
    'nvm alias default 20',
    'ln -sf "$(which node)" /usr/local/bin/node',
    'ln -sf "$(which npm)" /usr/local/bin/npm',
    'ln -sf "$(which npx)" /usr/local/bin/npx',
  ];
}

/**
 * Shared libraries Puppeteer/Chromium needs on Amazon Linux 2023 (no
 * `chromium` package ships). Deploys fetch Chrome via
 * `npx puppeteer browsers install chrome`.
 */
export function chromiumDeps(): string[] {
  return [
    'dnf install -y \\',
    '  atk at-spi2-atk cairo cups-libs dbus-libs \\',
    '  libdrm libxkbcommon mesa-libgbm nspr nss \\',
    '  pango alsa-lib libXcomposite libXdamage libXext \\',
    '  libXfixes libXi libXrandr xorg-x11-fonts-Type1 dejavu-sans-fonts || true',
  ];
}

/**
 * Install Caddy (arch-aware static binary) and configure automatic HTTPS via
 * Let's Encrypt, reverse-proxying `domain` → `127.0.0.1:upstreamPort`.
 * Replaces a per-service ALB. Handles WebSocket upgrades transparently.
 */
export function installCaddy(domain: string, upstreamPort: number): string[] {
  return [
    '# ── Caddy: automatic HTTPS + reverse proxy (replaces an ALB) ──',
    'CADDY_ARCH=amd64; [ "$(uname -m)" = "aarch64" ] && CADDY_ARCH=arm64',
    'curl -fsSL "https://caddyserver.com/api/download?os=linux&arch=${CADDY_ARCH}" -o /usr/local/bin/caddy',
    'chmod +x /usr/local/bin/caddy',
    'id -u caddy >/dev/null 2>&1 || useradd --system --home /var/lib/caddy --shell /usr/sbin/nologin caddy',
    'mkdir -p /etc/caddy /var/lib/caddy',
    'chown -R caddy:caddy /var/lib/caddy',
    'cat > /etc/caddy/Caddyfile << CADDYEOF',
    `${domain} {`,
    `    reverse_proxy 127.0.0.1:${upstreamPort}`,
    '}',
    'CADDYEOF',
    "cat > /etc/systemd/system/caddy.service << 'CADDYSVC'",
    '[Unit]',
    'Description=Caddy web server',
    'After=network.target network-online.target',
    'Requires=network-online.target',
    '[Service]',
    'User=caddy',
    'Group=caddy',
    'Environment=XDG_DATA_HOME=/var/lib/caddy',
    'Environment=XDG_CONFIG_HOME=/var/lib/caddy',
    'ExecStart=/usr/local/bin/caddy run --config /etc/caddy/Caddyfile',
    'ExecReload=/usr/local/bin/caddy reload --config /etc/caddy/Caddyfile --force',
    'AmbientCapabilities=CAP_NET_BIND_SERVICE',
    'Restart=on-failure',
    'RestartSec=5',
    '[Install]',
    'WantedBy=multi-user.target',
    'CADDYSVC',
    'systemctl daemon-reload',
    'systemctl enable caddy',
    'systemctl start caddy || true',
  ];
}

/** systemd unit for the Node application (started/restarted by the deploy pipeline). */
export function appSystemdUnit(opts: {
  description: string;
  serviceName: string;
  workDir: string;
}): string[] {
  return [
    `cat > /etc/systemd/system/${opts.serviceName}.service << 'SVCEOF'`,
    '[Unit]',
    `Description=${opts.description}`,
    'After=network.target',
    '[Service]',
    'Type=simple',
    'User=ec2-user',
    `WorkingDirectory=${opts.workDir}`,
    `EnvironmentFile=${opts.workDir}/.env`,
    'ExecStart=/usr/local/bin/node build/app.mjs',
    'Restart=on-failure',
    'RestartSec=10',
    'StandardOutput=journal',
    'StandardError=journal',
    '[Install]',
    'WantedBy=multi-user.target',
    'SVCEOF',
    'systemctl daemon-reload',
    `systemctl enable ${opts.serviceName}`,
  ];
}

/** Shell lines that read a Secrets Manager JSON secret into shell variables. */
export function readJsonSecret(secretArn: string, varPrefix: string, keys: string[]): string[] {
  const lines = [
    `${varPrefix}_JSON=$(aws secretsmanager get-secret-value --secret-id "${secretArn}" --query SecretString --output text)`,
  ];
  for (const key of keys) {
    lines.push(`${varPrefix}_${key.toUpperCase()}=$(echo "$${varPrefix}_JSON" | jq -r .${key})`);
  }
  return lines;
}
