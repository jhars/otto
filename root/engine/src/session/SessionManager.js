import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import { FeatureIR } from '../ir/FeatureIR.js';

/**
 * Minimal, persisted session manager for the otto engine.
 * State lives under <repoRoot>/.otto/ so work survives restarts. It holds the
 * current framework-neutral FeatureIR plus lightweight history and last error.
 */
export class SessionManager {
  constructor(config) {
    this.config = config;
    this.dir = path.join(config.repoRoot || process.cwd(), '.otto');
    this.sessionsDir = path.join(this.dir, 'sessions');
    this.currentPath = path.join(this.dir, 'current-session.json');
    this.currentSession = this._load();
  }

  _ensureDirs() {
    fs.mkdirSync(this.sessionsDir, { recursive: true });
  }

  _load() {
    try {
      if (fs.existsSync(this.currentPath)) {
        const data = JSON.parse(fs.readFileSync(this.currentPath, 'utf8'));
        data.ir = FeatureIR.from(data.ir);
        return data;
      }
    } catch (e) {
      console.error(`[otto] could not load session: ${e.message}`);
    }
    return null;
  }

  _persist() {
    try {
      this._ensureDirs();
      const out = { ...this.currentSession, ir: this.currentSession.ir.toJSON() };
      fs.writeFileSync(this.currentPath, JSON.stringify(out, null, 2));
    } catch (e) {
      console.error(`[otto] could not persist session: ${e.message}`);
    }
  }

  /** Start a session only when one is not already active (design tools). */
  ensure({ description, entityName, role } = {}) {
    if (this.currentSession) return this.currentSession;
    return this.start({ description: description || 'design', entityName, role });
  }

  start({ description, entityName, role } = {}) {
    this.currentSession = {
      id: randomUUID(),
      status: 'active',
      currentStep: 'describe',
      pattern: this.config.activePattern,
      createdAt: new Date().toISOString(),
      ir: new FeatureIR({ description, name: entityName, entityName, role }),
      history: [],
      lastError: null,
    };
    this.log('start_feature', { description, entityName, role });
    this._persist();
    return this.currentSession;
  }

  require() {
    if (!this.currentSession) {
      throw new Error('No active session. Call otto_start_feature first.');
    }
    return this.currentSession;
  }

  get ir() {
    return this.require().ir;
  }

  setStep(step) {
    this.require().currentStep = step;
    this._persist();
  }

  log(action, detail) {
    if (!this.currentSession) return;
    this.currentSession.history.push({ at: new Date().toISOString(), action, detail: detail ?? null });
    this._persist();
  }

  handleError(error, step) {
    if (!this.currentSession) return;
    this.currentSession.lastError = { message: error?.message || String(error), step, at: new Date().toISOString() };
    this.currentSession.status = 'error';
    this._persist();
  }

  clear() {
    this.currentSession = null;
    try {
      if (fs.existsSync(this.currentPath)) fs.unlinkSync(this.currentPath);
    } catch (e) {
      console.error(`[otto] could not clear session: ${e.message}`);
    }
    return { cleared: true };
  }

  snapshot() {
    if (!this.currentSession) return { snapshotId: null };
    this._ensureDirs();
    const id = `${Date.now()}-${this.currentSession.id.slice(0, 8)}`;
    const out = { ...this.currentSession, ir: this.currentSession.ir.toJSON() };
    fs.writeFileSync(path.join(this.sessionsDir, `${id}.json`), JSON.stringify(out, null, 2));
    return { snapshotId: id };
  }
}
