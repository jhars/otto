import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomUUID } from 'crypto';
import { StateSnapshot } from './StateSnapshot.js';
import { ErrorRecovery } from './ErrorRecovery.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * SessionManager - Manages session lifecycle, persistence, and state
 */
export class SessionManager {
  constructor(config) {
    this.config = config;
    this.currentSession = null;
    this.sessionDir = path.resolve(__dirname, '../../.gql-generator');
    this.currentSessionPath = path.join(this.sessionDir, 'current-session.json');
    this.sessionsDir = path.join(this.sessionDir, 'sessions');

    // Ensure directories exist
    this.ensureDirectories();

    // Try to load existing session
    this.loadCurrentSession();
  }

  /**
   * Ensure all required directories exist
   */
  ensureDirectories() {
    const dirs = [
      this.sessionDir,
      this.sessionsDir,
      path.join(this.sessionDir, 'snapshots'),
      path.join(this.sessionDir, 'errors')
    ];

    dirs.forEach(dir => {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    });
  }

  /**
   * Create a new session
   * @returns {Object} New session object
   */
  createSession() {
    const session = {
      id: randomUUID(),
      startedAt: new Date().toISOString(),
      lastUpdatedAt: new Date().toISOString(),
      status: 'active',
      config: {
        projectName: this.config.projectName,
        serverRoot: this.config.server.root,
        clientRoot: this.config.client.root
      },
      currentStep: 'describe',
      stepHistory: [],
      feature: {
        name: null,
        description: null,
        entityName: null,
        action: null
      },
      schema: {
        tableName: null,
        fields: [],
        confirmed: false
      },
      figma: {
        enabled: false,
        url: null,
        fileKey: null,
        nodeId: null,
        extractedData: null
      },
      generatedFiles: [],
      lastError: null
    };

    this.currentSession = session;
    this.saveSession();
    
    // Create initial snapshot
    StateSnapshot.create(session, 'init');

    return session;
  }

  /**
   * Load the current session from disk
   * @returns {Object|null} Session object or null
   */
  loadCurrentSession() {
    if (fs.existsSync(this.currentSessionPath)) {
      try {
        const data = fs.readFileSync(this.currentSessionPath, 'utf-8');
        this.currentSession = JSON.parse(data);
        
        // Check for unresolved errors
        const lastError = ErrorRecovery.getLastError(this.currentSession.id);
        if (lastError) {
          this.currentSession.lastError = lastError;
          this.currentSession.status = 'error';
        }
        
        return this.currentSession;
      } catch (error) {
        console.error('Failed to load current session:', error);
        return null;
      }
    }
    return null;
  }

  /**
   * Get current session (create if none exists)
   * @returns {Object} Current session
   */
  getSession() {
    if (!this.currentSession) {
      return this.createSession();
    }
    return this.currentSession;
  }

  /**
   * Save current session to disk
   */
  saveSession() {
    if (!this.currentSession) {
      return;
    }

    this.currentSession.lastUpdatedAt = new Date().toISOString();

    // Save to current session file
    fs.writeFileSync(
      this.currentSessionPath,
      JSON.stringify(this.currentSession, null, 2)
    );

    // Also archive to sessions directory
    const archivePath = path.join(
      this.sessionsDir,
      `${this.currentSession.startedAt.replace(/:/g, '-')}-${this.currentSession.id}.json`
    );
    fs.writeFileSync(
      archivePath,
      JSON.stringify(this.currentSession, null, 2)
    );
  }

  /**
   * Update session state
   * @param {Object} updates - Partial session updates
   * @param {boolean} createSnapshot - Whether to create snapshot before update
   */
  updateSession(updates, createSnapshot = true) {
    if (!this.currentSession) {
      this.createSession();
    }

    // Create snapshot before update if requested
    if (createSnapshot) {
      StateSnapshot.create(
        this.currentSession,
        updates.currentStep || this.currentSession.currentStep
      );
    }

    // Apply updates
    this.currentSession = {
      ...this.currentSession,
      ...updates,
      lastUpdatedAt: new Date().toISOString()
    };

    this.saveSession();
  }

  /**
   * Move to next step in workflow
   * @param {string} nextStep - Next step name
   * @param {Object} stepData - Data for completed step
   */
  advanceStep(nextStep, stepData = {}) {
    if (!this.currentSession) {
      this.createSession();
    }

    // Record step completion
    this.currentSession.stepHistory.push({
      step: this.currentSession.currentStep,
      completedAt: new Date().toISOString(),
      data: stepData
    });

    // Move to next step
    this.currentSession.currentStep = nextStep;
    this.saveSession();
  }

  /**
   * Handle error during session
   * @param {Error} error - Error object
   * @param {string} step - Step where error occurred
   */
  handleError(error, step) {
    if (!this.currentSession) {
      return;
    }

    // Get latest snapshot ID
    const snapshots = StateSnapshot.list(this.currentSession.id);
    const latestSnapshot = snapshots.length > 0 ? snapshots[0].id : null;

    // Log error
    const errorRecord = ErrorRecovery.logError(
      this.currentSession.id,
      error,
      step,
      latestSnapshot
    );

    // Update session
    this.currentSession.status = 'error';
    this.currentSession.lastError = errorRecord;
    this.saveSession();
  }

  /**
   * Restore session from snapshot
   * @param {string} snapshotId - Snapshot ID or 'latest'
   * @returns {boolean} Success
   */
  restoreSession(snapshotId = 'latest') {
    if (!this.currentSession) {
      return false;
    }

    const restoredState = ErrorRecovery.restoreFromSnapshot(
      this.currentSession.id,
      snapshotId
    );

    if (!restoredState) {
      return false;
    }

    // Update current session with restored state
    this.currentSession = {
      ...restoredState,
      status: 'active',
      lastUpdatedAt: new Date().toISOString()
    };

    this.saveSession();
    return true;
  }

  /**
   * Clear current session and start fresh
   */
  clearSession() {
    if (this.currentSession) {
      // Clear snapshots and errors
      StateSnapshot.clear(this.currentSession.id);
      ErrorRecovery.clearErrors(this.currentSession.id);
    }

    // Delete current session file
    if (fs.existsSync(this.currentSessionPath)) {
      fs.unlinkSync(this.currentSessionPath);
    }

    this.currentSession = null;
  }

  /**
   * List all historical sessions
   * @returns {Array} Array of session metadata
   */
  listSessions() {
    if (!fs.existsSync(this.sessionsDir)) {
      return [];
    }

    return fs.readdirSync(this.sessionsDir)
      .filter(f => f.endsWith('.json'))
      .map(filename => {
        const sessionPath = path.join(this.sessionsDir, filename);
        try {
          const data = fs.readFileSync(sessionPath, 'utf-8');
          const session = JSON.parse(data);
          return {
            id: session.id,
            startedAt: session.startedAt,
            lastUpdatedAt: session.lastUpdatedAt,
            status: session.status,
            feature: session.feature.name,
            entityName: session.feature.entityName
          };
        } catch (error) {
          return null;
        }
      })
      .filter(s => s !== null)
      .sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));
  }

  /**
   * Add a generated file record
   * @param {string} filePath - File path
   * @param {string} type - File type
   * @param {string} status - File status
   */
  addGeneratedFile(filePath, type, status = 'pending') {
    if (!this.currentSession) {
      return;
    }

    this.currentSession.generatedFiles.push({
      path: filePath,
      type,
      status,
      timestamp: new Date().toISOString()
    });

    this.saveSession();
  }

  /**
   * Update generated file status
   * @param {string} filePath - File path
   * @param {string} status - New status
   */
  updateFileStatus(filePath, status) {
    if (!this.currentSession) {
      return;
    }

    const file = this.currentSession.generatedFiles.find(f => f.path === filePath);
    if (file) {
      file.status = status;
      this.saveSession();
    }
  }
}







