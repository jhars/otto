/**
 * Config + secrets loading.
 *
 * Precedence (highest first):
 *   - API keys: environment, then the user config (`~/.config/ottoline/config.json`).
 *   - Settings: project config (`<projectRoot>/.otto/ottoline.json`), then user config.
 *
 * Project config is written by `otto init` so a project gets its own default
 * model / agent / control defaults and ottoline runs "alongside" it with no
 * extra setup. Secrets are never stored in the project config.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { ControlState, ProviderId } from './providers/types.js';

/**
 * Inbound "attachment" ingest settings (Teams / Bitbucket / mock). Non-secret
 * only: provider credentials never live in the project config — they come from
 * env or the user config, like API keys.
 */
export interface AttachmentSettings {
  /** Master switch for the ingest spine. Default: false (opt-in). */
  enabled?: boolean;
  /** Enabled source ids (default: all known adapters). */
  sources?: string[];
  /** Override the ingest socket path (else `$OTTOLINE_INGEST_SOCK`). */
  socketPath?: string;
}

export interface OttolineSettings {
  defaultModelId?: string;
  /** Bias the default model toward one provider when no defaultModelId is set. */
  preferredProvider?: ProviderId;
  controls?: Partial<ControlState>;
  /** Inbound attachment ingest configuration. */
  attachments?: AttachmentSettings;
}

export interface OttolineConfig {
  anthropicApiKey?: string;
  cursorApiKey?: string;
  settings: OttolineSettings;
  /** User-level config file (`~/.config/ottoline/config.json`). */
  userConfigPath: string;
  /** Project-level config file (`<projectRoot>/.otto/ottoline.json`), when known. */
  projectConfigPath?: string;
}

export const DEFAULT_CONTROLS: ControlState = {
  effort: 'medium',
  maxMode: false,
  streaming: true,
  allowShell: false,
  contextPaths: [],
};

function userConfigDir(): string {
  const base = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return path.join(base, 'ottoline');
}

export function userConfigPath(): string {
  return path.join(userConfigDir(), 'config.json');
}

export function projectConfigPath(projectRoot: string): string {
  return path.join(projectRoot, '.otto', 'ottoline.json');
}

function readJsonSafe(p: string): Record<string, unknown> | null {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8')) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function mergeSettings(base: OttolineSettings, next: OttolineSettings): OttolineSettings {
  return {
    ...base,
    ...next,
    controls: { ...(base.controls ?? {}), ...(next.controls ?? {}) },
    attachments: { ...(base.attachments ?? {}), ...(next.attachments ?? {}) },
  };
}

/** Resolve the effective attachment settings (raw block, defaults applied downstream). */
export function resolveAttachments(settings: OttolineSettings): AttachmentSettings {
  return settings.attachments ?? {};
}

export function loadConfig(projectRoot?: string): OttolineConfig {
  const userPath = userConfigPath();
  const userFile = readJsonSafe(userPath) ?? {};
  const userKeys = (userFile as { apiKeys?: Record<string, string> }).apiKeys ?? {};
  const userSettings: OttolineSettings = (userFile.settings as OttolineSettings) ?? {};

  let settings = userSettings;
  let projPath: string | undefined;
  if (projectRoot) {
    projPath = projectConfigPath(projectRoot);
    const projFile = readJsonSafe(projPath);
    if (projFile) {
      const projSettings: OttolineSettings = (projFile.settings as OttolineSettings) ?? (projFile as OttolineSettings);
      settings = mergeSettings(userSettings, projSettings ?? {});
    }
  }

  return {
    anthropicApiKey:
      process.env.ANTHROPIC_API_KEY || userKeys.anthropic || (userFile.anthropicApiKey as string) || undefined,
    cursorApiKey:
      process.env.CURSOR_API_KEY || userKeys.cursor || (userFile.cursorApiKey as string) || undefined,
    settings,
    userConfigPath: userPath,
    projectConfigPath: projPath,
  };
}

/**
 * Persist non-secret settings. Writes to the project config when a project root
 * is given (so each project keeps its own defaults), else the user config.
 * Existing settings are merged, never clobbered.
 */
export function saveSettings(settings: OttolineSettings, projectRoot?: string): void {
  try {
    if (projectRoot) {
      const p = projectConfigPath(projectRoot);
      fs.mkdirSync(path.dirname(p), { recursive: true });
      const existing = readJsonSafe(p) ?? {};
      const prev = (existing.settings as OttolineSettings) ?? {};
      const next = { ...existing, settings: mergeSettings(prev, settings) };
      fs.writeFileSync(p, JSON.stringify(next, null, 2));
      return;
    }
    const dir = userConfigDir();
    const p = userConfigPath();
    fs.mkdirSync(dir, { recursive: true });
    const existing = readJsonSafe(p) ?? {};
    const prev = (existing.settings as OttolineSettings) ?? {};
    const next = { ...existing, settings: mergeSettings(prev, settings) };
    fs.writeFileSync(p, JSON.stringify(next, null, 2));
  } catch {
    /* best effort */
  }
}

export function resolveControls(settings: OttolineSettings): ControlState {
  return { ...DEFAULT_CONTROLS, ...(settings.controls ?? {}) };
}
