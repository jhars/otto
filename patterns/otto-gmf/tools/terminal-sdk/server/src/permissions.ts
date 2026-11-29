import type { ClientMessage, ContextConfig } from './protocol.js';

export interface ValidationResult {
  allowed: boolean;
  reason?: string;
  resolvedCommand?: string;
  resolvedCwd?: string;
}

export function validateMessage(
  msg: ClientMessage,
  config: ContextConfig,
  params?: Record<string, string>,
): ValidationResult {
  switch (config.permissionLevel) {
    case 'stepId':
      return validateStepId(msg, config, params);
    case 'allowlisted':
      return validateAllowlisted(msg, config);
    case 'sandboxed':
      return validateSandboxed(msg, config);
    case 'unrestricted':
      return validateUnrestricted(msg);
    default:
      return { allowed: false, reason: `Unknown permission level: ${config.permissionLevel}` };
  }
}

function validateStepId(
  msg: ClientMessage,
  config: ContextConfig,
  params?: Record<string, string>,
): ValidationResult {
  if (msg.type !== 'run') {
    return { allowed: false, reason: `Permission level "stepId" only accepts "run" messages, got "${msg.type}"` };
  }

  if (!config.steps) {
    return { allowed: false, reason: 'No steps defined in context config' };
  }

  const step = config.steps[msg.stepId];
  if (!step) {
    return { allowed: false, reason: `Unknown step: "${msg.stepId}". Available: ${Object.keys(config.steps).join(', ')}` };
  }

  if (!step.environments.includes(msg.env)) {
    return { allowed: false, reason: `Step "${msg.stepId}" not available in "${msg.env}" environment. Allowed: ${step.environments.join(', ')}` };
  }

  const isStaging = msg.env === 'staging' || msg.env === 'prod';
  let command = isStaging && step.stagingCommand ? step.stagingCommand : step.command;

  const mergedParams = { ...params, ...msg.params };
  for (const [key, value] of Object.entries(mergedParams)) {
    command = command.replace(new RegExp(`\\$\\{${key}\\}`, 'g'), value);
  }

  const unresolvedParam = command.match(/\$\{(\w+)\}/);
  if (unresolvedParam) {
    return { allowed: false, reason: `Missing required parameter: ${unresolvedParam[1]}` };
  }

  return { allowed: true, resolvedCommand: command, resolvedCwd: step.cwd };
}

function validateAllowlisted(msg: ClientMessage, config: ContextConfig): ValidationResult {
  if (msg.type !== 'exec') {
    return { allowed: false, reason: `Permission level "allowlisted" only accepts "exec" messages, got "${msg.type}"` };
  }

  if (config.blockedPatterns) {
    for (const pattern of config.blockedPatterns) {
      if (globMatch(msg.command, pattern)) {
        return { allowed: false, reason: `Command matches blocked pattern: "${pattern}"` };
      }
    }
  }

  if (config.allowedPatterns) {
    const matched = config.allowedPatterns.some(p => globMatch(msg.command, p));
    if (!matched) {
      return { allowed: false, reason: `Command does not match any allowed pattern` };
    }
  }

  if (msg.cwd && config.allowedCwds) {
    const cwdAllowed = config.allowedCwds.some(allowed => msg.cwd!.startsWith(allowed));
    if (!cwdAllowed) {
      return { allowed: false, reason: `Working directory "${msg.cwd}" is outside allowed directories` };
    }
  }

  return { allowed: true, resolvedCommand: msg.command, resolvedCwd: msg.cwd };
}

function validateSandboxed(msg: ClientMessage, config: ContextConfig): ValidationResult {
  if (msg.type === 'input' || msg.type === 'resize') {
    return { allowed: true };
  }
  if (msg.type === 'kill') {
    return { allowed: true };
  }
  return { allowed: false, reason: `Sandboxed mode uses interactive PTY via "input" messages` };
}

function validateUnrestricted(msg: ClientMessage): ValidationResult {
  if (process.env.NODE_ENV === 'production') {
    return { allowed: false, reason: 'Unrestricted mode is disabled in production' };
  }
  return { allowed: true };
}

function globMatch(input: string, pattern: string): boolean {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*');
  return new RegExp(`^${escaped}$`).test(input);
}
