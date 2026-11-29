import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { ContextConfig } from './protocol.js';

const loadedConfigs = new Map<string, ContextConfig>();

export function loadConfigs(configDir: string): void {
  loadedConfigs.clear();

  const files = readdirSync(configDir).filter(f => f.endsWith('.json'));
  for (const file of files) {
    const filePath = join(configDir, file);
    const raw = readFileSync(filePath, 'utf-8');
    const config: ContextConfig = JSON.parse(raw);
    loadedConfigs.set(config.context, config);
    console.log(`[registry] Loaded context "${config.context}" (${config.permissionLevel}) from ${file}`);
  }

  if (loadedConfigs.size === 0) {
    console.warn(`[registry] No config files found in ${configDir}`);
  }
}

export function getConfig(context: string): ContextConfig | undefined {
  return loadedConfigs.get(context);
}

export function getDefaultConfig(): ContextConfig | undefined {
  const configs = Array.from(loadedConfigs.values());
  return configs[0];
}

export function listContexts(): string[] {
  return Array.from(loadedConfigs.keys());
}

export function resolveWorkingDir(cwd: string, baseDir: string): string {
  if (cwd.startsWith('/')) {
    return cwd;
  }
  return resolve(baseDir, cwd);
}
