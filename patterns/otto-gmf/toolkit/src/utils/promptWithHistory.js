import readline from 'readline';
import chalk from 'chalk';
import { loadHistory, saveToHistory } from './history.js';

/**
 * Create a prompt with command history support (up/down arrows)
 * @param {string} question - The question to ask
 * @param {Function} validator - Optional validation function
 * @returns {Promise<string>} User's input
 */
export async function promptWithHistory(question, validator = null) {
  return new Promise((resolve, reject) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true
    });

    // Load history
    const history = loadHistory();
    let historyIndex = history.length;
    let currentInput = '';

    // Setup readline with history
    rl.history = history.slice().reverse(); // readline expects reversed history

    rl.question(question + ' ', (answer) => {
      rl.close();

      // Validate if validator provided
      if (validator) {
        const validation = validator(answer);
        if (validation !== true) {
          console.log(chalk.red(`✗ ${validation}`));
          // Ask again
          promptWithHistory(question, validator).then(resolve).catch(reject);
          return;
        }
      }

      // Save to history
      if (answer && answer.trim().length > 0) {
        saveToHistory(answer);
      }

      resolve(answer);
    });

    // Handle Ctrl+C
    rl.on('SIGINT', () => {
      console.log('\n');
      process.exit(0);
    });
  });
}







