import { execSync, exec } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { createDatabaseAdapter } from '../utils/databaseAdapter.js';
import { getWorkspaceRoot } from '../utils/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Port configuration
const SERVER_PORTS = [4000, 3000, 5000, 8000, 9000];
const CLIENT_PORTS = [8081, 8080, 8082, 8083];
const DEBUGGER_PORTS = [9229, 9230, 9231];
const STORYBOOK_PORTS = [7007];
const DB_PORTS = [5432, 5433, 5434]; // Check but don't kill

/**
 * Create preflight check tool definitions
 * @returns {Array} Array of tool definitions
 */
export function createPreflightTools() {
  return [
    {
      name: 'gql-preflight-check',
      description: 'Comprehensive preflight check: kill legacy processes, check database status, run tests (excluding snapshots), and analyze snapshot dependencies.',
      inputSchema: {
        type: 'object',
        properties: {
          skipTests: {
            type: 'boolean',
            description: 'Skip running tests',
            default: false,
          },
          skipSnapshotAnalysis: {
            type: 'boolean',
            description: 'Skip snapshot dependency analysis',
            default: false,
          },
        },
        required: [],
      },
    },
    {
      name: 'gql-preflight-check-client',
      description: 'Client-only preflight check: kill Metro/Expo processes, close iOS simulators, clear derived data, and report database status.',
      inputSchema: {
        type: 'object',
        properties: {
          clearDerivedData: {
            type: 'boolean',
            description: 'Clear Xcode derived data',
            default: false,
          },
          closeSimulators: {
            type: 'boolean',
            description: 'Close running iOS simulators',
            default: true,
          },
        },
        required: [],
      },
    },
    {
      name: 'gql-preflight-check-server',
      description: 'Server-only preflight check: kill GraphQL/nodemon/TypeScript watch processes and report database status.',
      inputSchema: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
  ];
}

/**
 * Kill processes on a specific port
 * @param {number} port - Port number
 * @param {string} description - Description of what's running on that port
 * @returns {Object} Result with killed status
 */
function killPortProcess(port, description) {
  try {
    const pids = execSync(`lsof -ti:${port} 2>/dev/null`, { encoding: 'utf-8' }).trim();
    if (pids) {
      execSync(`kill -9 ${pids}`, { stdio: 'ignore' });
      return { killed: true, port, message: `✅ Killed process on port ${port} (${description})` };
    }
    return { killed: false, port, message: `ℹ️  No process on port ${port}` };
  } catch (error) {
    return { killed: false, port, message: `ℹ️  No process on port ${port}` };
  }
}

/**
 * Check if a port has a process (without killing)
 * @param {number} port - Port number
 * @returns {boolean} True if port has a process
 */
function checkPortProcess(port) {
  try {
    const pids = execSync(`lsof -ti:${port} 2>/dev/null`, { encoding: 'utf-8' }).trim();
    return !!pids;
  } catch (error) {
    return false;
  }
}

/**
 * Kill processes matching a pattern
 * @param {string} pattern - Process pattern to match
 * @param {string} description - Description of the processes
 * @returns {Object} Result with killed status
 */
function killProcessPattern(pattern, description) {
  try {
    const checkResult = execSync(`pgrep -f '${pattern}' 2>/dev/null || true`, { encoding: 'utf-8' }).trim();
    if (!checkResult) {
      return { killed: false, message: `ℹ️  No ${description}` };
    }
    
    execSync(`pkill -9 -f '${pattern}' 2>/dev/null`, { stdio: 'ignore' });
    return { killed: true, message: `✅ Killed ${description}` };
  } catch (error) {
    return { killed: false, message: `ℹ️  No ${description}` };
  }
}

/**
 * Kill all legacy client processes
 * @returns {Object} Results of killing client processes
 */
function killClientProcesses() {
  const results = [];
  let killedAny = false;

  // Kill Metro bundler on all possible ports
  for (const port of CLIENT_PORTS) {
    const desc = port === 8081 ? 'Metro bundler' : `Metro fallback port ${port}`;
    const result = killPortProcess(port, desc);
    if (result.killed) {
      results.push(result);
      killedAny = true;
    }
  }

  // Kill Storybook WebSocket server
  for (const port of STORYBOOK_PORTS) {
    const result = killPortProcess(port, 'Storybook WebSocket');
    if (result.killed) {
      results.push(result);
      killedAny = true;
    }
  }

  // Kill Expo processes
  const expo = killProcessPattern('expo start', 'Expo processes');
  if (expo.killed) {
    results.push(expo);
    killedAny = true;
  }

  // Kill React Native Metro processes
  const metro = killProcessPattern('react-native.*metro', 'Metro processes');
  if (metro.killed) {
    results.push(metro);
    killedAny = true;
  }

  // Report ports that were checked but had nothing
  const checkedPorts = [...CLIENT_PORTS, ...STORYBOOK_PORTS].filter(
    p => !results.some(r => r.port === p)
  );
  if (checkedPorts.length > 0) {
    results.push({
      killed: false,
      message: `ℹ️  Checked ports with no processes: ${checkedPorts.join(', ')}`,
    });
  }

  return { results, killedAny };
}

/**
 * Kill all legacy server processes.
 * @param {Object} [config] - Project config with server.processName
 * @returns {Object} Results of killing server processes
 */
function killServerProcesses(config) {
  const results = [];
  let killedAny = false;
  const serverName = config?.server?.processName || path.basename(config?.server?.root || '');

  // Kill GraphQL server on all possible ports
  for (const port of SERVER_PORTS) {
    const desc = port === 4000 ? 'GraphQL server' : `Server fallback port ${port}`;
    const result = killPortProcess(port, desc);
    if (result.killed) {
      results.push(result);
      killedAny = true;
    }
  }

  // Kill Node.js debugger on all possible ports
  for (const port of DEBUGGER_PORTS) {
    const desc = port === 9229 ? 'Node.js debugger' : `Debugger fallback port ${port}`;
    const result = killPortProcess(port, desc);
    if (result.killed) {
      results.push(result);
      killedAny = true;
    }
  }

  if (serverName) {
    const tsc = killProcessPattern(`tsc.*watch.*${serverName}`, 'TypeScript watch processes');
    if (tsc.killed) { results.push(tsc); killedAny = true; }

    const codegen = killProcessPattern(`graphql-codegen.*watch.*${serverName}`, 'GraphQL codegen watch processes');
    if (codegen.killed) { results.push(codegen); killedAny = true; }

    const nodemon = killProcessPattern(`nodemon.*${serverName}`, 'nodemon processes');
    if (nodemon.killed) { results.push(nodemon); killedAny = true; }

    const serverApp = killProcessPattern(`node.*${serverName}.*app.mjs`, 'server app processes');
    if (serverApp.killed) { results.push(serverApp); killedAny = true; }
  }

  // Report checked ports
  const checkedPorts = [...SERVER_PORTS, ...DEBUGGER_PORTS].filter(
    p => !results.some(r => r.port === p)
  );
  if (checkedPorts.length > 0) {
    results.push({
      killed: false,
      message: `ℹ️  Checked fallback ports: ${checkedPorts.join(', ')} (none in use)`,
    });
  }

  return { results, killedAny };
}

/**
 * Close iOS simulators
 * @returns {Object} Result of closing simulators
 */
function closeIOSSimulators() {
  try {
    // Check for booted simulators
    const bootedSims = execSync('xcrun simctl list devices | grep Booted || true', { encoding: 'utf-8' }).trim();
    
    if (bootedSims) {
      execSync('xcrun simctl shutdown all 2>/dev/null', { stdio: 'ignore' });
      return { closed: true, message: '✅ Closed all iOS simulators' };
    }
    return { closed: false, message: 'ℹ️  No iOS simulators running' };
  } catch (error) {
    return { closed: false, message: `⚠️  Could not check/close simulators: ${error.message}` };
  }
}

/**
 * Clear Xcode derived data
 * @returns {Object} Result of clearing derived data
 */
function clearDerivedData() {
  try {
    const derivedDataPath = path.join(process.env.HOME, 'Library/Developer/Xcode/DerivedData');
    if (fs.existsSync(derivedDataPath)) {
      execSync(`rm -rf "${derivedDataPath}"/*`, { stdio: 'ignore' });
      return { cleared: true, message: '✅ Cleared Xcode derived data' };
    }
    return { cleared: false, message: 'ℹ️  No derived data to clear' };
  } catch (error) {
    return { cleared: false, message: `⚠️  Could not clear derived data: ${error.message}` };
  }
}

/**
 * Run tests and parse results
 * @param {string} projectType - 'server' or 'client'
 * @param {Object} config - Configuration object
 * @returns {Promise<Object>} Test results
 */
async function runTests(projectType, config) {
  const wsRoot = getWorkspaceRoot();
  
  let testDir;
  let testCommand;
  
  if (projectType === 'server') {
    testDir = path.resolve(wsRoot, config.server?.root || 'server');
    testCommand = 'npm test -- --json --outputFile=test-results.json 2>/dev/null || npm test -- --json 2>&1';
  } else {
    testDir = path.resolve(wsRoot, config.client?.root || 'client');
    testCommand = 'npm test -- --json --testPathIgnorePatterns="snapshot" --outputFile=test-results.json 2>/dev/null || npm test -- --json --testPathIgnorePatterns="snapshot" 2>&1';
  }

  try {
    const output = execSync(testCommand, {
      cwd: testDir,
      encoding: 'utf-8',
      timeout: 300000, // 5 minutes
      maxBuffer: 10 * 1024 * 1024, // 10MB
    });

    // Try to parse JSON output
    try {
      // Look for JSON in output
      const jsonMatch = output.match(/\{[\s\S]*"numTotalTests"[\s\S]*\}/);
      if (jsonMatch) {
        const testResults = JSON.parse(jsonMatch[0]);
        return parseTestResults(testResults, projectType);
      }
    } catch (parseError) {
      // JSON parsing failed, try to read from file
      const resultsFile = path.join(testDir, 'test-results.json');
      if (fs.existsSync(resultsFile)) {
        const fileContent = fs.readFileSync(resultsFile, 'utf-8');
        const testResults = JSON.parse(fileContent);
        fs.unlinkSync(resultsFile); // Clean up
        return parseTestResults(testResults, projectType);
      }
    }

    // Fallback: parse text output
    return parseTextTestOutput(output, projectType);
  } catch (error) {
    // Tests might have failed (exit code !== 0) but still have output
    if (error.stdout) {
      try {
        const jsonMatch = error.stdout.match(/\{[\s\S]*"numTotalTests"[\s\S]*\}/);
        if (jsonMatch) {
          const testResults = JSON.parse(jsonMatch[0]);
          return parseTestResults(testResults, projectType);
        }
      } catch (parseError) {
        // Ignore parse errors
      }
      return parseTextTestOutput(error.stdout, projectType);
    }
    
    return {
      success: false,
      projectType,
      error: error.message,
      summary: { total: 0, passed: 0, failed: 0, skipped: 0 },
      failingTests: [],
    };
  }
}

/**
 * Parse Jest JSON test results
 * @param {Object} results - Jest JSON results
 * @param {string} projectType - 'server' or 'client'
 * @returns {Object} Parsed results
 */
function parseTestResults(results, projectType) {
  const failingTests = [];
  
  if (results.testResults) {
    for (const testFile of results.testResults) {
      if (testFile.status === 'failed' || testFile.numFailingTests > 0) {
        const failedAssertions = (testFile.assertionResults || [])
          .filter(a => a.status === 'failed')
          .map(a => a.title || a.fullName);
        
        if (failedAssertions.length > 0) {
          failingTests.push({
            file: testFile.name,
            tests: failedAssertions,
          });
        }
      }
    }
  }

  return {
    success: results.numFailedTests === 0,
    projectType,
    summary: {
      total: results.numTotalTests || 0,
      passed: results.numPassedTests || 0,
      failed: results.numFailedTests || 0,
      skipped: results.numPendingTests || 0,
    },
    failingTests,
  };
}

/**
 * Parse text test output when JSON is not available
 * @param {string} output - Test output text
 * @param {string} projectType - 'server' or 'client'
 * @returns {Object} Parsed results
 */
function parseTextTestOutput(output, projectType) {
  // Try to extract summary from Jest output
  const summaryMatch = output.match(/Tests:\s+(\d+)\s+failed,\s+(\d+)\s+passed,\s+(\d+)\s+total/i);
  const passedOnlyMatch = output.match(/Tests:\s+(\d+)\s+passed,\s+(\d+)\s+total/i);
  
  let summary = { total: 0, passed: 0, failed: 0, skipped: 0 };
  
  if (summaryMatch) {
    summary = {
      total: parseInt(summaryMatch[3]),
      passed: parseInt(summaryMatch[2]),
      failed: parseInt(summaryMatch[1]),
      skipped: 0,
    };
  } else if (passedOnlyMatch) {
    summary = {
      total: parseInt(passedOnlyMatch[2]),
      passed: parseInt(passedOnlyMatch[1]),
      failed: 0,
      skipped: 0,
    };
  }

  // Extract failing test files
  const failingTests = [];
  const failPattern = /FAIL\s+(.+\.test\.[tj]sx?)/g;
  let match;
  while ((match = failPattern.exec(output)) !== null) {
    failingTests.push({
      file: match[1],
      tests: ['(see full output for details)'],
    });
  }

  return {
    success: summary.failed === 0,
    projectType,
    summary,
    failingTests,
    rawOutput: output.slice(0, 2000), // Truncate for display
  };
}

/**
 * Analyze snapshot test dependencies
 * @param {Object} config - Configuration object
 * @returns {Promise<Object>} Snapshot analysis results
 */
async function analyzeSnapshotTests(config) {
  const workspaceRoot = getWorkspaceRoot();
  const clientDir = path.resolve(workspaceRoot, config.client?.root || 'client');
  const docsDir = path.join(workspaceRoot, 'resources/docs');

  try {
    // Get changed files since last commit
    let changedFiles = [];
    try {
      const gitOutput = execSync('git diff --name-only HEAD', {
        cwd: workspaceRoot,
        encoding: 'utf-8',
      }).trim();
      changedFiles = gitOutput ? gitOutput.split('\n').filter(f => f) : [];
    } catch (gitError) {
      // Also check staged files
      try {
        const stagedOutput = execSync('git diff --name-only --cached', {
          cwd: workspaceRoot,
          encoding: 'utf-8',
        }).trim();
        changedFiles = stagedOutput ? stagedOutput.split('\n').filter(f => f) : [];
      } catch (e) {
        // Git not available or not a repo
      }
    }

    // Find all snapshot test files
    const snapshotTests = [];
    const snapshotPattern = /__tests__.*\.test\.(tsx?|jsx?)$/;
    
    function findSnapshotTests(dir) {
      if (!fs.existsSync(dir)) return;
      
      const items = fs.readdirSync(dir, { withFileTypes: true });
      for (const item of items) {
        const fullPath = path.join(dir, item.name);
        if (item.isDirectory() && !item.name.includes('node_modules')) {
          findSnapshotTests(fullPath);
        } else if (item.isFile() && snapshotPattern.test(item.name)) {
          // Check if it uses toMatchSnapshot
          try {
            const content = fs.readFileSync(fullPath, 'utf-8');
            if (content.includes('toMatchSnapshot') || content.includes('Snapshot')) {
              snapshotTests.push(fullPath);
            }
          } catch (e) {
            // Skip files we can't read
          }
        }
      }
    }

    findSnapshotTests(clientDir);

    // Analyze dependencies for each snapshot test
    const affectedTests = [];
    const dependencyGraph = {};

    for (const testFile of snapshotTests) {
      const relativePath = path.relative(workspaceRoot, testFile);
      const deps = await crawlDependencies(testFile, workspaceRoot, new Set());
      dependencyGraph[relativePath] = deps;

      // Check if any changed file affects this test
      const affectedBy = changedFiles.filter(changedFile => {
        return deps.some(dep => dep.includes(changedFile) || changedFile.includes(dep));
      });

      if (affectedBy.length > 0) {
        affectedTests.push({
          testFile: relativePath,
          affectedBy,
          dependencyCount: deps.length,
        });
      }
    }

    // Generate markdown report
    const report = generateSnapshotAnalysisReport({
      changedFiles,
      snapshotTests: snapshotTests.map(t => path.relative(workspaceRoot, t)),
      affectedTests,
      dependencyGraph,
      timestamp: new Date().toISOString(),
    });

    // Save report
    const reportPath = path.join(docsDir, 'SNAPSHOT_TEST_ANALYSIS.md');
    fs.mkdirSync(docsDir, { recursive: true });
    fs.writeFileSync(reportPath, report);

    return {
      success: true,
      changedFilesCount: changedFiles.length,
      snapshotTestsCount: snapshotTests.length,
      affectedTestsCount: affectedTests.length,
      affectedTests,
      reportPath: path.relative(workspaceRoot, reportPath),
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Crawl file dependencies recursively
 * @param {string} filePath - File to analyze
 * @param {string} rootDir - Root directory
 * @param {Set} visited - Already visited files
 * @param {number} depth - Current recursion depth
 * @returns {Promise<Array>} List of dependencies
 */
async function crawlDependencies(filePath, rootDir, visited, depth = 0) {
  if (depth > 10 || visited.has(filePath)) return [];
  visited.add(filePath);

  const deps = [];
  
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const dir = path.dirname(filePath);

    // Match import statements
    const importPatterns = [
      /import\s+.*?from\s+['"](.+?)['"]/g,
      /import\s*\(\s*['"](.+?)['"]\s*\)/g,
      /require\s*\(\s*['"](.+?)['"]\s*\)/g,
    ];

    for (const pattern of importPatterns) {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const importPath = match[1];
        
        // Skip node_modules and external packages
        if (!importPath.startsWith('.') && !importPath.startsWith('@/')) continue;

        // Resolve the import path
        let resolvedPath;
        if (importPath.startsWith('@/')) {
          resolvedPath = path.join(rootDir, importPath.slice(2));
        } else {
          resolvedPath = path.resolve(dir, importPath);
        }

        // Try different extensions
        const extensions = ['', '.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx', '/index.js'];
        for (const ext of extensions) {
          const fullPath = resolvedPath + ext;
          if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
            const relativePath = path.relative(rootDir, fullPath);
            deps.push(relativePath);
            
            // Recursively crawl dependencies
            const subDeps = await crawlDependencies(fullPath, rootDir, visited, depth + 1);
            deps.push(...subDeps);
            break;
          }
        }
      }
    }
  } catch (error) {
    // Skip files we can't read
  }

  return [...new Set(deps)];
}

/**
 * Generate markdown report for snapshot analysis
 * @param {Object} data - Analysis data
 * @returns {string} Markdown content
 */
function generateSnapshotAnalysisReport(data) {
  const lines = [
    '# Snapshot Test Analysis Report',
    '',
    `Generated: ${data.timestamp}`,
    '',
    '## Summary',
    '',
    `- **Changed files since last commit:** ${data.changedFiles.length}`,
    `- **Total snapshot tests:** ${data.snapshotTests.length}`,
    `- **Potentially affected tests:** ${data.affectedTests.length}`,
    '',
  ];

  if (data.changedFiles.length > 0) {
    lines.push('## Changed Files', '');
    for (const file of data.changedFiles) {
      lines.push(`- \`${file}\``);
    }
    lines.push('');
  }

  if (data.affectedTests.length > 0) {
    lines.push('## Affected Snapshot Tests', '');
    lines.push('These snapshot tests may need to be updated:', '');
    
    for (const test of data.affectedTests) {
      lines.push(`### \`${test.testFile}\``, '');
      lines.push(`Dependencies: ${test.dependencyCount} files`, '');
      lines.push('Affected by changes to:', '');
      for (const file of test.affectedBy) {
        lines.push(`- \`${file}\``);
      }
      lines.push('');
    }
  } else {
    lines.push('## No Affected Tests', '');
    lines.push('No snapshot tests appear to be affected by the current changes.', '');
  }

  if (data.snapshotTests.length > 0) {
    lines.push('## All Snapshot Tests', '');
    for (const test of data.snapshotTests) {
      lines.push(`- \`${test}\``);
    }
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Check debugger configuration for database safety
 * @returns {Object} Debugger check results
 */
function checkDebuggerConfiguration() {
  const workspaceRoot = getWorkspaceRoot();
  const issues = [];
  
  try {
    // Check launch.json
    const launchPath = path.join(workspaceRoot, '.vscode/launch.json');
    if (fs.existsSync(launchPath)) {
      const content = fs.readFileSync(launchPath, 'utf-8');
      
      // Look for PostgreSQL-related commands that might interfere
      if (content.includes('brew services stop postgresql') || 
          content.includes('pg_ctl stop') ||
          content.includes('tell application "Postgres" to quit')) {
        issues.push('launch.json contains commands that may stop PostgreSQL');
      }
    }

    // Check tasks.json
    const tasksPath = path.join(workspaceRoot, '.vscode/tasks.json');
    if (fs.existsSync(tasksPath)) {
      const content = fs.readFileSync(tasksPath, 'utf-8');
      
      // PostgreSQL stop commands are commented out, which is fine
      // Only flag if they're active
      const uncommentedContent = content.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
      
      if (uncommentedContent.includes('brew services stop postgresql') || 
          uncommentedContent.includes('pg_ctl stop') ||
          uncommentedContent.includes('tell application "Postgres" to quit')) {
        issues.push('tasks.json contains active commands that may stop PostgreSQL');
      }
    }

    return {
      success: issues.length === 0,
      issues,
      message: issues.length === 0 
        ? '✅ No issues found - debugger won\'t restart database'
        : `⚠️ Found ${issues.length} potential issue(s)`,
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
      issues: [],
    };
  }
}

/**
 * Format test results for terminal output
 * @param {Object} results - Test results
 * @returns {string} Formatted output
 */
function formatTestOutput(results) {
  const lines = [];
  
  const status = results.success ? '✅' : '❌';
  const projectName = results.projectType === 'server' ? 'Server' : 'Client';
  const snapshotNote = results.projectType === 'client' ? ' (snapshots excluded)' : '';
  
  lines.push(`  ${projectName} Tests: ${results.summary.passed} passed, ${results.summary.failed} failed, ${results.summary.skipped} skipped${snapshotNote}`);
  
  if (results.failingTests && results.failingTests.length > 0) {
    lines.push('');
    lines.push('  ❌ Failing Tests:');
    for (const failing of results.failingTests) {
      lines.push(`    ${failing.file}`);
      for (const test of failing.tests) {
        lines.push(`     - ${test}`);
      }
    }
  }

  return lines.join('\n');
}

/**
 * Handle preflight check tool calls
 * @param {string} name - Tool name
 * @param {Object} args - Tool arguments
 * @param {Object} context - Server context
 * @returns {Promise<Object>} Tool result
 */
export async function handlePreflightTool(name, args, context) {
  const { config } = context;
  const outputLines = [
    '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━',
    '  Preflight Check Results',
    '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━',
    '',
  ];

  switch (name) {
    case 'gql-preflight-check': {
      const results = {
        processes: { client: null, server: null },
        database: null,
        tests: { server: null, client: null },
        snapshotAnalysis: null,
        debuggerCheck: null,
      };

      // 1. Kill all legacy processes
      outputLines.push('🔍 Process Status:');
      
      const clientProcs = killClientProcesses();
      const serverProcs = killServerProcesses(config);
      
      results.processes.client = clientProcs;
      results.processes.server = serverProcs;
      
      for (const r of [...clientProcs.results, ...serverProcs.results]) {
        outputLines.push(`  ${r.message}`);
      }
      outputLines.push('');

      // 2. Check database status with smart prompting
      const dbAdapter = createDatabaseAdapter();
      const dbPromptInfo = await dbAdapter.getPromptInfo();
      results.database = dbPromptInfo;
      
      const adapterDesc = dbPromptInfo.details.adapter === 'postgres-app' ? ' (menu bar elephant)' : '';
      outputLines.push(`💾 Database Status (${dbPromptInfo.details.type} via ${dbPromptInfo.details.adapter}${adapterDesc}):`);
      
      switch (dbPromptInfo.status) {
        case 'running':
          outputLines.push(`  ✅ Database is running and connected`);
          if (dbPromptInfo.details.database) outputLines.push(`  Database: ${dbPromptInfo.details.database}`);
          if (dbPromptInfo.details.user) outputLines.push(`  User: ${dbPromptInfo.details.user}`);
          break;
        case 'stopped':
          outputLines.push(`  ⚠️  Database is not running`);
          outputLines.push('');
          outputLines.push(`  🔔 PROMPT: ${dbPromptInfo.prompt}`);
          outputLines.push(`     [Y] Start ${dbPromptInfo.details.adapter === 'postgres-app' ? 'Postgres.app' : 'database'}`);
          outputLines.push(`     [N] Skip - I'll start it manually`);
          break;
        case 'hung':
          outputLines.push(`  ❌ Database appears hung (connection timeout)`);
          outputLines.push('');
          outputLines.push(`  🔔 PROMPT: ${dbPromptInfo.prompt}`);
          outputLines.push(`     [Y] Restart database`);
          outputLines.push(`     [N] Skip - I'll handle it manually`);
          break;
        case 'starting':
          outputLines.push(`  ⏳ Database is starting up...`);
          break;
      }
      outputLines.push('');

      // 3. Run tests (unless skipped)
      if (!args.skipTests) {
        outputLines.push('🧪 Test Results:');
        
        try {
          const serverTests = await runTests('server', config);
          results.tests.server = serverTests;
          outputLines.push(formatTestOutput(serverTests));
        } catch (error) {
          outputLines.push(`  Server Tests: ❌ Error - ${error.message}`);
        }
        
        try {
          const clientTests = await runTests('client', config);
          results.tests.client = clientTests;
          outputLines.push(formatTestOutput(clientTests));
        } catch (error) {
          outputLines.push(`  Client Tests: ❌ Error - ${error.message}`);
        }
        
        outputLines.push('');
      }

      // 4. Snapshot analysis (unless skipped)
      if (!args.skipSnapshotAnalysis) {
        outputLines.push('📸 Snapshot Analysis:');
        
        const snapshotAnalysis = await analyzeSnapshotTests(config);
        results.snapshotAnalysis = snapshotAnalysis;
        
        if (snapshotAnalysis.success) {
          outputLines.push(`  ✅ Analysis saved to: ${snapshotAnalysis.reportPath}`);
          outputLines.push(`  ℹ️  ${snapshotAnalysis.changedFilesCount} files changed since last commit`);
          if (snapshotAnalysis.affectedTestsCount > 0) {
            outputLines.push(`  ⚠️  ${snapshotAnalysis.affectedTestsCount} snapshot test(s) may be affected`);
          } else {
            outputLines.push(`  ✅ No snapshot tests affected by current changes`);
          }
        } else {
          outputLines.push(`  ⚠️  Analysis failed: ${snapshotAnalysis.error}`);
        }
        
        outputLines.push('');
      }

      // 5. Debugger configuration check
      outputLines.push('🔧 Debugger Configuration:');
      const debuggerCheck = checkDebuggerConfiguration();
      results.debuggerCheck = debuggerCheck;
      outputLines.push(`  ${debuggerCheck.message}`);
      for (const issue of debuggerCheck.issues) {
        outputLines.push(`    - ${issue}`);
      }

      return {
        success: true,
        results,
        output: outputLines.join('\n'),
      };
    }

    case 'gql-preflight-check-client': {
      const results = {
        processes: null,
        simulators: null,
        derivedData: null,
        database: null,
      };

      outputLines.push('🔍 Client Process Status:');
      
      // Kill client processes
      const clientProcs = killClientProcesses();
      results.processes = clientProcs;
      
      for (const r of clientProcs.results) {
        outputLines.push(`  ${r.message}`);
      }
      outputLines.push('');

      // Close simulators if requested
      if (args.closeSimulators !== false) {
        outputLines.push('📱 iOS Simulators:');
        const simResult = closeIOSSimulators();
        results.simulators = simResult;
        outputLines.push(`  ${simResult.message}`);
        outputLines.push('');
      }

      // Clear derived data if requested
      if (args.clearDerivedData) {
        outputLines.push('🗑️  Derived Data:');
        const clearResult = clearDerivedData();
        results.derivedData = clearResult;
        outputLines.push(`  ${clearResult.message}`);
        outputLines.push('');
      }

      // Database status (informational only)
      const dbAdapter = createDatabaseAdapter();
      const dbPromptInfo = await dbAdapter.getPromptInfo();
      results.database = dbPromptInfo;
      
      const adapterDesc = dbPromptInfo.details.adapter === 'postgres-app' ? ' (menu bar elephant)' : '';
      outputLines.push(`💾 Database Status (${dbPromptInfo.details.type} via ${dbPromptInfo.details.adapter}${adapterDesc}):`);
      outputLines.push(`  Status: ${dbPromptInfo.status}`);
      outputLines.push(`  ℹ️  Client preflight does not modify database state`);

      return {
        success: true,
        results,
        output: outputLines.join('\n'),
      };
    }

    case 'gql-preflight-check-server': {
      const results = {
        processes: null,
        database: null,
      };

      outputLines.push('🔍 Server Process Status:');
      
      // Kill server processes
      const serverProcs = killServerProcesses(config);
      results.processes = serverProcs;
      
      for (const r of serverProcs.results) {
        outputLines.push(`  ${r.message}`);
      }
      outputLines.push('');

      // Database status (informational only)
      const dbAdapter = createDatabaseAdapter();
      const dbPromptInfo = await dbAdapter.getPromptInfo();
      results.database = dbPromptInfo;
      
      const adapterDesc = dbPromptInfo.details.adapter === 'postgres-app' ? ' (menu bar elephant)' : '';
      outputLines.push(`💾 Database Status (${dbPromptInfo.details.type} via ${dbPromptInfo.details.adapter}${adapterDesc}):`);
      outputLines.push(`  Status: ${dbPromptInfo.status}`);
      if (dbPromptInfo.status === 'running') {
        outputLines.push(`  ✅ Database is running`);
      } else {
        outputLines.push(`  ⚠️  Database is ${dbPromptInfo.status}`);
      }
      outputLines.push(`  ℹ️  Server preflight does not modify database state`);

      return {
        success: true,
        results,
        output: outputLines.join('\n'),
      };
    }

    default:
      return {
        success: false,
        error: `Unknown preflight tool: ${name}`,
      };
  }
}

export default { createPreflightTools, handlePreflightTool };
