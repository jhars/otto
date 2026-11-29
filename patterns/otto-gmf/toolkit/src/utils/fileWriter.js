import fs from 'fs';
import path from 'path';
import chalk from 'chalk';

/**
 * Safely write a file with backup if it already exists
 * @param {string} filePath - Path to write to
 * @param {string} content - Content to write
 * @param {Object} options - Options
 */
export function safeWriteFile(filePath, content, options = {}) {
  const { backup = true, overwrite = false } = options;

  // Ensure directory exists
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  // Check if file exists
  if (fs.existsSync(filePath)) {
    if (!overwrite) {
      console.log(chalk.yellow(`⚠️  File already exists: ${filePath}`));
      console.log(chalk.yellow('   Skipping to avoid overwrite'));
      return false;
    }

    // Create backup
    if (backup) {
      const backupPath = `${filePath}.backup`;
      fs.copyFileSync(filePath, backupPath);
      console.log(chalk.gray(`   Created backup: ${backupPath}`));
    }
  }

  // Write file
  fs.writeFileSync(filePath, content, 'utf-8');
  console.log(chalk.green(`✓ Created: ${filePath}`));
  return true;
}

/**
 * Append content to a file
 * @param {string} filePath - Path to file
 * @param {string} content - Content to append
 */
export function appendToFile(filePath, content) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`File does not exist: ${filePath}`);
  }

  fs.appendFileSync(filePath, content, 'utf-8');
  console.log(chalk.green(`✓ Updated: ${filePath}`));
}

/**
 * Insert content before a specific marker in a file
 * @param {string} filePath - Path to file
 * @param {string} marker - Marker to insert before
 * @param {string} content - Content to insert
 */
export function insertBeforeMarker(filePath, marker, content) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`File does not exist: ${filePath}`);
  }

  const fileContent = fs.readFileSync(filePath, 'utf-8');
  const markerIndex = fileContent.indexOf(marker);

  if (markerIndex === -1) {
    throw new Error(`Marker not found in file: ${marker}`);
  }

  const before = fileContent.substring(0, markerIndex);
  const after = fileContent.substring(markerIndex);
  const newContent = before + content + after;

  fs.writeFileSync(filePath, newContent, 'utf-8');
  console.log(chalk.green(`✓ Updated: ${filePath}`));
}

/**
 * Insert content after a specific marker in a file
 * @param {string} filePath - Path to file
 * @param {string} marker - Marker to insert after
 * @param {string} content - Content to insert
 */
export function insertAfterMarker(filePath, marker, content) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`File does not exist: ${filePath}`);
  }

  const fileContent = fs.readFileSync(filePath, 'utf-8');
  const markerIndex = fileContent.indexOf(marker);

  if (markerIndex === -1) {
    throw new Error(`Marker not found in file: ${marker}`);
  }

  const insertIndex = markerIndex + marker.length;
  const before = fileContent.substring(0, insertIndex);
  const after = fileContent.substring(insertIndex);
  const newContent = before + content + after;

  fs.writeFileSync(filePath, newContent, 'utf-8');
  console.log(chalk.green(`✓ Updated: ${filePath}`));
}

/**
 * Read file content
 * @param {string} filePath - Path to file
 * @returns {string} File content
 */
export function readFile(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`File does not exist: ${filePath}`);
  }
  return fs.readFileSync(filePath, 'utf-8');
}

/**
 * Check if content exists in file
 * @param {string} filePath - Path to file
 * @param {string} searchString - String to search for
 * @returns {boolean}
 */
export function fileContains(filePath, searchString) {
  if (!fs.existsSync(filePath)) {
    return false;
  }
  const content = fs.readFileSync(filePath, 'utf-8');
  return content.includes(searchString);
}







