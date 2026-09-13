import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * StateSnapshot - Point-in-time state capture for error recovery
 */
export class StateSnapshot {
  /**
   * Create a snapshot of the current session state
   * @param {Object} session - Current session state
   * @param {string} step - Current step name
   * @returns {Object} Snapshot metadata
   */
  static create(session, step) {
    const timestamp = new Date().toISOString();
    const snapshotId = `${step}-${Date.now()}`;
    
    const snapshot = {
      id: snapshotId,
      sessionId: session.id,
      step,
      timestamp,
      state: JSON.parse(JSON.stringify(session)) // Deep clone
    };

    // Save snapshot to disk
    const snapshotDir = this.getSnapshotDir(session.id);
    if (!fs.existsSync(snapshotDir)) {
      fs.mkdirSync(snapshotDir, { recursive: true });
    }

    const snapshotPath = path.join(snapshotDir, `${snapshotId}.json`);
    fs.writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 2));

    return {
      id: snapshotId,
      timestamp,
      step,
      path: snapshotPath
    };
  }

  /**
   * Load a snapshot by ID
   * @param {string} sessionId - Session ID
   * @param {string} snapshotId - Snapshot ID
   * @returns {Object|null} Snapshot data or null
   */
  static load(sessionId, snapshotId) {
    const snapshotPath = path.join(
      this.getSnapshotDir(sessionId),
      `${snapshotId}.json`
    );

    if (!fs.existsSync(snapshotPath)) {
      return null;
    }

    try {
      const data = fs.readFileSync(snapshotPath, 'utf-8');
      return JSON.parse(data);
    } catch (error) {
      console.error(`Failed to load snapshot ${snapshotId}:`, error);
      return null;
    }
  }

  /**
   * Get the latest snapshot for a session
   * @param {string} sessionId - Session ID
   * @returns {Object|null} Latest snapshot or null
   */
  static loadLatest(sessionId) {
    const snapshotDir = this.getSnapshotDir(sessionId);
    
    if (!fs.existsSync(snapshotDir)) {
      return null;
    }

    const files = fs.readdirSync(snapshotDir)
      .filter(f => f.endsWith('.json'))
      .sort()
      .reverse();

    if (files.length === 0) {
      return null;
    }

    const latestPath = path.join(snapshotDir, files[0]);
    try {
      const data = fs.readFileSync(latestPath, 'utf-8');
      return JSON.parse(data);
    } catch (error) {
      console.error('Failed to load latest snapshot:', error);
      return null;
    }
  }

  /**
   * List all snapshots for a session
   * @param {string} sessionId - Session ID
   * @returns {Array} Array of snapshot metadata
   */
  static list(sessionId) {
    const snapshotDir = this.getSnapshotDir(sessionId);
    
    if (!fs.existsSync(snapshotDir)) {
      return [];
    }

    return fs.readdirSync(snapshotDir)
      .filter(f => f.endsWith('.json'))
      .map(filename => {
        const snapshotPath = path.join(snapshotDir, filename);
        try {
          const data = fs.readFileSync(snapshotPath, 'utf-8');
          const snapshot = JSON.parse(data);
          return {
            id: snapshot.id,
            step: snapshot.step,
            timestamp: snapshot.timestamp
          };
        } catch (error) {
          return null;
        }
      })
      .filter(s => s !== null)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }

  /**
   * Delete all snapshots for a session
   * @param {string} sessionId - Session ID
   */
  static clear(sessionId) {
    const snapshotDir = this.getSnapshotDir(sessionId);
    
    if (fs.existsSync(snapshotDir)) {
      fs.rmSync(snapshotDir, { recursive: true, force: true });
    }
  }

  /**
   * Get the snapshot directory path
   * @param {string} sessionId - Session ID
   * @returns {string} Directory path
   */
  static getSnapshotDir(sessionId) {
    const rootDir = path.resolve(__dirname, '../../.gql-generator/snapshots', sessionId);
    return rootDir;
  }
}







