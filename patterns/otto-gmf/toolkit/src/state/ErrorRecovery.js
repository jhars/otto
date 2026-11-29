import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { StateSnapshot } from './StateSnapshot.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * ErrorRecovery - Error tracking and state rollback
 */
export class ErrorRecovery {
  /**
   * Log an error with context
   * @param {string} sessionId - Session ID
   * @param {Error} error - Error object
   * @param {string} step - Step where error occurred
   * @param {string} snapshotId - Snapshot ID before error
   * @returns {Object} Error record
   */
  static logError(sessionId, error, step, snapshotId) {
    const errorRecord = {
      message: error.message,
      stack: error.stack,
      step,
      timestamp: new Date().toISOString(),
      snapshotId,
      resolved: false
    };

    // Load existing errors for this session
    const errors = this.loadErrors(sessionId);
    errors.push(errorRecord);

    // Save to disk
    const errorPath = this.getErrorPath(sessionId);
    const errorDir = path.dirname(errorPath);
    if (!fs.existsSync(errorDir)) {
      fs.mkdirSync(errorDir, { recursive: true });
    }

    fs.writeFileSync(errorPath, JSON.stringify(errors, null, 2));

    return errorRecord;
  }

  /**
   * Load all errors for a session
   * @param {string} sessionId - Session ID
   * @returns {Array} Array of error records
   */
  static loadErrors(sessionId) {
    const errorPath = this.getErrorPath(sessionId);
    
    if (!fs.existsSync(errorPath)) {
      return [];
    }

    try {
      const data = fs.readFileSync(errorPath, 'utf-8');
      return JSON.parse(data);
    } catch (error) {
      console.error('Failed to load errors:', error);
      return [];
    }
  }

  /**
   * Get the last unresolved error
   * @param {string} sessionId - Session ID
   * @returns {Object|null} Last error or null
   */
  static getLastError(sessionId) {
    const errors = this.loadErrors(sessionId);
    const unresolved = errors.filter(e => !e.resolved);
    return unresolved.length > 0 ? unresolved[unresolved.length - 1] : null;
  }

  /**
   * Mark an error as resolved
   * @param {string} sessionId - Session ID
   * @param {number} errorIndex - Index of error to resolve (-1 for last)
   */
  static resolveError(sessionId, errorIndex = -1) {
    const errors = this.loadErrors(sessionId);
    
    if (errors.length === 0) {
      return;
    }

    const index = errorIndex === -1 ? errors.length - 1 : errorIndex;
    if (index >= 0 && index < errors.length) {
      errors[index].resolved = true;
      errors[index].resolvedAt = new Date().toISOString();

      const errorPath = this.getErrorPath(sessionId);
      fs.writeFileSync(errorPath, JSON.stringify(errors, null, 2));
    }
  }

  /**
   * Restore session from snapshot
   * @param {string} sessionId - Session ID
   * @param {string} snapshotId - Snapshot ID (or 'latest')
   * @returns {Object|null} Restored session state
   */
  static restoreFromSnapshot(sessionId, snapshotId = 'latest') {
    const snapshot = snapshotId === 'latest'
      ? StateSnapshot.loadLatest(sessionId)
      : StateSnapshot.load(sessionId, snapshotId);

    if (!snapshot) {
      return null;
    }

    // Mark last error as resolved since we're recovering
    this.resolveError(sessionId);

    return snapshot.state;
  }

  /**
   * Clear all errors for a session
   * @param {string} sessionId - Session ID
   */
  static clearErrors(sessionId) {
    const errorPath = this.getErrorPath(sessionId);
    if (fs.existsSync(errorPath)) {
      fs.unlinkSync(errorPath);
    }
  }

  /**
   * Get error file path
   * @param {string} sessionId - Session ID
   * @returns {string} Error file path
   */
  static getErrorPath(sessionId) {
    return path.resolve(
      __dirname,
      '../../.gql-generator/errors',
      `${sessionId}-errors.json`
    );
  }
}







