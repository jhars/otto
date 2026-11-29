import { execSync, exec } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Default database configurations for supported adapters
 */
const DEFAULT_CONFIGS = {
  'postgres-app': {
    type: 'postgresql',
    adapter: 'postgres-app',
    connection: {
      host: 'localhost',
      port: 5432,
    },
    management: {
      startCommand: 'open -a Postgres',
      stopCommand: "osascript -e 'tell application \"Postgres\" to quit'",
      statusCommand: 'pg_isready -h localhost -p 5432',
      processCheck: 'pgrep -x "Postgres"',
      hungTimeout: 30000,
    },
  },
  homebrew: {
    type: 'postgresql',
    adapter: 'homebrew',
    connection: {
      host: 'localhost',
      port: 5432,
    },
    management: {
      startCommand: 'brew services start postgresql@17',
      stopCommand: 'brew services stop postgresql@17',
      statusCommand: 'pg_isready -h localhost -p 5432',
      processCheck: 'pgrep -f "postgres"',
      hungTimeout: 30000,
    },
  },
  mysql: {
    type: 'mysql',
    adapter: 'mysql',
    connection: {
      host: 'localhost',
      port: 3306,
    },
    management: {
      startCommand: 'brew services start mysql',
      stopCommand: 'brew services stop mysql',
      statusCommand: 'mysqladmin ping -h localhost',
      processCheck: 'pgrep -f "mysqld"',
      hungTimeout: 30000,
    },
  },
  sqlite: {
    type: 'sqlite',
    adapter: 'sqlite',
    connection: {},
    management: {
      startCommand: null,
      stopCommand: null,
      statusCommand: null,
      processCheck: null,
      hungTimeout: null,
    },
  },
};

/**
 * Database Adapter class for universal database management
 * Supports PostgreSQL (Postgres.app, Homebrew), MySQL, SQLite
 */
export class DatabaseAdapter {
  /**
   * Create a new DatabaseAdapter instance
   * @param {Object} config - Database configuration object
   */
  constructor(config = null) {
    this.config = config || this.loadConfig();
    this.type = this.config.database?.type || 'postgresql';
    this.adapter = this.config.database?.adapter || 'postgres-app';
    this.management = this.config.database?.management || DEFAULT_CONFIGS[this.adapter]?.management;
    this.connection = this.config.database?.connection || DEFAULT_CONFIGS[this.adapter]?.connection;
  }

  /**
   * Load configuration from file or use defaults
   * @returns {Object} Configuration object
   */
  loadConfig() {
    const configPath = path.resolve(__dirname, '../../config/database.config.json');
    
    try {
      if (fs.existsSync(configPath)) {
        const configContent = fs.readFileSync(configPath, 'utf-8');
        return JSON.parse(configContent);
      }
    } catch (error) {
      console.warn(`⚠️ Could not load database config from ${configPath}: ${error.message}`);
    }

    return {
      database: {
        ...DEFAULT_CONFIGS['postgres-app'],
        connection: {
          ...DEFAULT_CONFIGS['postgres-app'].connection,
          database: process.env.DB_NAME || 'postgres',
          user: process.env.DB_USER || process.env.USER || 'postgres',
          password: process.env.DB_PASSWORD || '',
        },
      },
    };
  }

  /**
   * Execute a shell command and return the result
   * @param {string} command - Command to execute
   * @param {Object} options - Execution options
   * @returns {Object} Result with success flag and output
   */
  executeCommand(command, options = {}) {
    try {
      const output = execSync(command, {
        encoding: 'utf-8',
        stdio: ['pipe', 'pipe', 'pipe'],
        timeout: options.timeout || 10000,
        ...options,
      });
      return { success: true, output: output.trim() };
    } catch (error) {
      return { success: false, error: error.message, code: error.status };
    }
  }

  /**
   * Check if Postgres.app is installed (macOS)
   * @returns {boolean} True if Postgres.app is installed
   */
  isPostgresAppInstalled() {
    return fs.existsSync('/Applications/Postgres.app');
  }

  /**
   * Check if the database process is running
   * @returns {boolean} True if process is running
   */
  isProcessRunning() {
    if (!this.management.processCheck) {
      return false;
    }

    const result = this.executeCommand(this.management.processCheck + ' > /dev/null 2>&1 && echo "running" || echo "stopped"');
    return result.success && result.output.includes('running');
  }

  /**
   * Check if the database is accepting connections
   * @returns {boolean} True if accepting connections
   */
  isAcceptingConnections() {
    if (!this.management.statusCommand) {
      // SQLite is always "accepting" since it's file-based
      return this.type === 'sqlite';
    }

    const result = this.executeCommand(this.management.statusCommand);
    return result.success;
  }

  /**
   * Test actual database connection with timeout
   * @returns {Promise<Object>} Connection test result
   */
  async testConnection() {
    const timeout = this.management.hungTimeout || 30000;

    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        resolve({ success: false, hung: true, message: 'Connection timed out' });
      }, timeout);

      // For PostgreSQL, try a simple query
      if (this.type === 'postgresql') {
        const host = this.connection.host || 'localhost';
        const port = this.connection.port || 5432;
        const db = this.connection.database || process.env.DB_NAME || 'postgres';
        const user = this.connection.user || process.env.DB_USER || 'postgres';

        const testCommand = `psql -h ${host} -p ${port} -U ${user} -d ${db} -c "SELECT 1;" -t -A`;
        
        exec(testCommand, { timeout: timeout }, (error, stdout, stderr) => {
          clearTimeout(timer);
          if (error) {
            resolve({ success: false, hung: false, message: error.message });
          } else {
            resolve({ success: true, hung: false, message: 'Connection successful' });
          }
        });
      } else if (this.type === 'mysql') {
        const host = this.connection.host || 'localhost';
        const port = this.connection.port || 3306;
        const user = this.connection.user || process.env.DB_USER || 'root';

        const testCommand = `mysql -h ${host} -P ${port} -u ${user} -e "SELECT 1;" 2>/dev/null`;
        
        exec(testCommand, { timeout: timeout }, (error, stdout, stderr) => {
          clearTimeout(timer);
          if (error) {
            resolve({ success: false, hung: false, message: error.message });
          } else {
            resolve({ success: true, hung: false, message: 'Connection successful' });
          }
        });
      } else if (this.type === 'sqlite') {
        // SQLite is file-based, just check if file exists
        clearTimeout(timer);
        const dbPath = this.connection.database;
        if (dbPath && fs.existsSync(dbPath)) {
          resolve({ success: true, hung: false, message: 'SQLite database file exists' });
        } else if (!dbPath) {
          resolve({ success: true, hung: false, message: 'SQLite (no specific database configured)' });
        } else {
          resolve({ success: false, hung: false, message: 'SQLite database file not found' });
        }
      } else {
        clearTimeout(timer);
        resolve({ success: false, hung: false, message: `Unknown database type: ${this.type}` });
      }
    });
  }

  /**
   * Get the current database status
   * @returns {Promise<string>} Status: 'running' | 'stopped' | 'hung' | 'starting'
   */
  async getStatus() {
    // Check if process is running
    const processRunning = this.isProcessRunning();
    
    // Check if accepting connections
    const acceptingConnections = this.isAcceptingConnections();

    // If process is running but not accepting connections, it might be starting
    if (processRunning && !acceptingConnections) {
      return 'starting';
    }

    // If not running and not accepting, it's stopped
    if (!processRunning && !acceptingConnections) {
      return 'stopped';
    }

    // If accepting connections, test actual connection to detect hung state
    if (acceptingConnections) {
      const connectionTest = await this.testConnection();
      if (connectionTest.hung) {
        return 'hung';
      }
      if (connectionTest.success) {
        return 'running';
      }
      // Connection failed but process is running - might be hung
      return 'hung';
    }

    return 'stopped';
  }

  /**
   * Get detailed status information
   * @returns {Promise<Object>} Detailed status object
   */
  async getDetailedStatus() {
    const status = await this.getStatus();
    const processRunning = this.isProcessRunning();
    const acceptingConnections = this.isAcceptingConnections();

    const details = {
      status,
      type: this.type,
      adapter: this.adapter,
      processRunning,
      acceptingConnections,
      host: this.connection.host || 'localhost',
      port: this.connection.port,
      database: this.connection.database || process.env.DB_NAME,
      user: this.connection.user || process.env.DB_USER,
    };

    // Add Postgres.app specific info
    if (this.adapter === 'postgres-app') {
      details.postgresAppInstalled = this.isPostgresAppInstalled();
      details.adapterDescription = 'menu bar elephant';
    }

    return details;
  }

  /**
   * Start the database server
   * @returns {Object} Result with success flag and message
   */
  async start() {
    if (!this.management.startCommand) {
      return { success: false, message: `No start command for ${this.adapter} adapter` };
    }

    // Check if already running
    const status = await this.getStatus();
    if (status === 'running') {
      return { success: true, message: 'Database is already running', alreadyRunning: true };
    }

    console.log(`🚀 Starting database (${this.adapter})...`);
    const result = this.executeCommand(this.management.startCommand);

    if (result.success) {
      // Wait for database to be ready
      let attempts = 0;
      const maxAttempts = 30;
      
      while (attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        const newStatus = await this.getStatus();
        if (newStatus === 'running') {
          return { success: true, message: `Database started successfully (${this.adapter})` };
        }
        attempts++;
      }

      return { success: false, message: 'Database started but not responding after 30 seconds' };
    }

    return { success: false, message: `Failed to start database: ${result.error}` };
  }

  /**
   * Stop the database server
   * @returns {Object} Result with success flag and message
   */
  async stop() {
    if (!this.management.stopCommand) {
      return { success: false, message: `No stop command for ${this.adapter} adapter` };
    }

    // Check if already stopped
    const status = await this.getStatus();
    if (status === 'stopped') {
      return { success: true, message: 'Database is already stopped', alreadyStopped: true };
    }

    console.log(`🛑 Stopping database (${this.adapter})...`);
    const result = this.executeCommand(this.management.stopCommand);

    if (result.success) {
      // Wait for database to stop
      let attempts = 0;
      const maxAttempts = 10;
      
      while (attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        const newStatus = await this.getStatus();
        if (newStatus === 'stopped') {
          return { success: true, message: `Database stopped successfully (${this.adapter})` };
        }
        attempts++;
      }

      // Force kill if graceful stop failed
      if (this.management.processCheck) {
        console.log('⚠️ Graceful stop failed, attempting force kill...');
        this.executeCommand(`pkill -9 -f postgres 2>/dev/null || true`);
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        const finalStatus = await this.getStatus();
        if (finalStatus === 'stopped') {
          return { success: true, message: 'Database force-stopped successfully' };
        }
      }

      return { success: false, message: 'Database stop command succeeded but process still running' };
    }

    return { success: false, message: `Failed to stop database: ${result.error}` };
  }

  /**
   * Restart the database server
   * @returns {Object} Result with success flag and message
   */
  async restart() {
    console.log(`🔄 Restarting database (${this.adapter})...`);
    
    const stopResult = await this.stop();
    if (!stopResult.success && !stopResult.alreadyStopped) {
      return { success: false, message: `Failed to stop database: ${stopResult.message}` };
    }

    // Wait a moment before starting
    await new Promise(resolve => setTimeout(resolve, 2000));

    const startResult = await this.start();
    if (!startResult.success) {
      return { success: false, message: `Failed to start database: ${startResult.message}` };
    }

    return { success: true, message: `Database restarted successfully (${this.adapter})` };
  }

  /**
   * Get prompt information based on current status
   * @returns {Promise<Object>} Prompt info with status, prompt message, and suggested action
   */
  async getPromptInfo() {
    const status = await this.getStatus();
    const details = await this.getDetailedStatus();

    switch (status) {
      case 'stopped':
        return {
          status: 'stopped',
          prompt: 'Database is not running. Would you like to start it?',
          action: 'start',
          details,
        };
      case 'running':
        return {
          status: 'running',
          message: 'Database is running and healthy',
          action: 'none',
          details,
        };
      case 'hung':
        return {
          status: 'hung',
          prompt: 'Database appears to be hung. Would you like to restart it?',
          action: 'restart',
          details,
        };
      case 'starting':
        return {
          status: 'starting',
          message: 'Database is starting up, please wait...',
          action: 'wait',
          details,
        };
      default:
        return {
          status: 'unknown',
          message: `Unknown database status: ${status}`,
          action: 'none',
          details,
        };
    }
  }
}

/**
 * Create a database adapter with auto-detection
 * @param {Object} config - Optional configuration
 * @returns {DatabaseAdapter} Database adapter instance
 */
export function createDatabaseAdapter(config = null) {
  // If no config provided, try to detect the best adapter
  if (!config) {
    // Check for Postgres.app first (preferred on macOS)
    if (fs.existsSync('/Applications/Postgres.app')) {
      return new DatabaseAdapter({
        database: DEFAULT_CONFIGS['postgres-app'],
      });
    }

    // Check for Homebrew PostgreSQL
    const brewResult = execSync('brew services list 2>/dev/null | grep postgresql || true', { encoding: 'utf-8' });
    if (brewResult.includes('postgresql')) {
      return new DatabaseAdapter({
        database: DEFAULT_CONFIGS['homebrew'],
      });
    }
  }

  return new DatabaseAdapter(config);
}

/**
 * Get default configurations for reference
 * @returns {Object} Default configurations
 */
export function getDefaultConfigs() {
  return DEFAULT_CONFIGS;
}

export default DatabaseAdapter;
