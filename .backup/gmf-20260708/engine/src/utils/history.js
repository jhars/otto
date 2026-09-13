import fs from 'fs';
import path from 'path';
import os from 'os';

/**
 * Get path to history file
 * @returns {string} History file path
 */
function getHistoryFilePath() {
  return path.join(os.homedir(), '.gql-mcp-fullstack-code-designer-history');
}

/**
 * Load command history from file
 * @returns {Array<string>} Array of previous commands
 */
export function loadHistory() {
  const historyPath = getHistoryFilePath();
  
  if (!fs.existsSync(historyPath)) {
    return [];
  }

  try {
    const content = fs.readFileSync(historyPath, 'utf-8');
    return content.split('\n').filter(line => line.trim().length > 0);
  } catch (error) {
    console.error('Error loading history:', error);
    return [];
  }
}

/**
 * Save command to history
 * @param {string} command - Command to save
 * @param {number} maxHistory - Maximum history size (default: 100)
 */
export function saveToHistory(command, maxHistory = 100) {
  if (!command || command.trim().length === 0) {
    return;
  }

  const historyPath = getHistoryFilePath();
  let history = loadHistory();

  // Remove duplicate if it exists
  history = history.filter(item => item !== command);

  // Add new command to the end
  history.push(command);

  // Keep only last maxHistory items
  if (history.length > maxHistory) {
    history = history.slice(history.length - maxHistory);
  }

  try {
    fs.writeFileSync(historyPath, history.join('\n') + '\n', 'utf-8');
  } catch (error) {
    console.error('Error saving history:', error);
  }
}

/**
 * Clear history file
 */
export function clearHistory() {
  const historyPath = getHistoryFilePath();
  
  try {
    if (fs.existsSync(historyPath)) {
      fs.unlinkSync(historyPath);
    }
  } catch (error) {
    console.error('Error clearing history:', error);
  }
}







