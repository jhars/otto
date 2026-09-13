import fs from 'fs';
import { pascalCase } from 'change-case';

/**
 * Update typeDefs.mts to include new module
 * @param {string} typeDefsPath - Path to typeDefs.mts
 * @param {string} moduleName - Name of the new module
 * @param {string} moduleFolder - Folder name of the module
 */
export function updateTypeDefs(typeDefsPath, moduleName, moduleFolder) {
  if (!fs.existsSync(typeDefsPath)) {
    throw new Error(`typeDefs.mts not found at ${typeDefsPath}`);
  }

  const content = fs.readFileSync(typeDefsPath, 'utf-8');
  const importName = pascalCase(moduleName);
  const importStatement = `import { ${importName} } from './${moduleFolder}';\n`;
  
  // Check if import already exists
  if (content.includes(importStatement.trim())) {
    console.log('Import already exists in typeDefs.mts');
    return false;
  }

  // Find the last import statement
  const importLines = content.split('\n').filter(line => line.startsWith('import'));
  const lastImportLine = importLines[importLines.length - 1];
  const lastImportIndex = content.indexOf(lastImportLine) + lastImportLine.length;

  // Insert new import after last import
  const before = content.substring(0, lastImportIndex);
  const after = content.substring(lastImportIndex);
  let newContent = before + '\n' + importStatement.trim() + after;

  // Add to types section
  const typesMarker = 'export default `#graphql';
  const typesIndex = newContent.indexOf(typesMarker);
  if (typesIndex !== -1) {
    // Find the first ${...} after the marker
    const firstTypeRef = newContent.indexOf('${', typesIndex);
    if (firstTypeRef !== -1) {
      const insertPos = firstTypeRef;
      const typeRef = `\${${importName}.types}\n  `;
      newContent = newContent.substring(0, insertPos) + typeRef + newContent.substring(insertPos);
    }
  }

  // Add to Query section
  const queryMarker = 'type Query {';
  const queryIndex = newContent.indexOf(queryMarker);
  if (queryIndex !== -1) {
    const firstQueryRef = newContent.indexOf('${', queryIndex);
    if (firstQueryRef !== -1) {
      const insertPos = firstQueryRef;
      const queryRef = `\${${importName}.queries}\n    `;
      newContent = newContent.substring(0, insertPos) + queryRef + newContent.substring(insertPos);
    }
  }

  // Add to Mutation section
  const mutationMarker = 'type Mutation {';
  const mutationIndex = newContent.indexOf(mutationMarker);
  if (mutationIndex !== -1) {
    const firstMutationRef = newContent.indexOf('${', mutationIndex);
    if (firstMutationRef !== -1) {
      const insertPos = firstMutationRef;
      const mutationRef = `\${${importName}.mutations}\n    `;
      newContent = newContent.substring(0, insertPos) + mutationRef + newContent.substring(insertPos);
    }
  }

  fs.writeFileSync(typeDefsPath, newContent, 'utf-8');
  return true;
}

/**
 * Update resolvers.mts to include new module
 * @param {string} resolversPath - Path to resolvers.mts
 * @param {string} moduleName - Name of the new module
 * @param {string} moduleFolder - Folder name of the module
 */
export function updateResolvers(resolversPath, moduleName, moduleFolder) {
  if (!fs.existsSync(resolversPath)) {
    throw new Error(`resolvers.mts not found at ${resolversPath}`);
  }

  const content = fs.readFileSync(resolversPath, 'utf-8');
  const importName = pascalCase(moduleName);
  const importStatement = `import { ${importName} } from './${moduleFolder}';\n`;
  
  // Check if import already exists
  if (content.includes(importStatement.trim())) {
    console.log('Import already exists in resolvers.mts');
    return false;
  }

  // Find the last import statement
  const importLines = content.split('\n').filter(line => line.startsWith('import'));
  const lastImportLine = importLines[importLines.length - 1];
  const lastImportIndex = content.indexOf(lastImportLine) + lastImportLine.length;

  // Insert new import after last import
  const before = content.substring(0, lastImportIndex);
  const after = content.substring(lastImportIndex);
  let newContent = before + '\n' + importStatement.trim() + after;

  // Add to Query resolvers
  const queryMarker = 'Query: {';
  const queryIndex = newContent.indexOf(queryMarker);
  if (queryIndex !== -1) {
    const firstQueryRef = newContent.indexOf('...', queryIndex);
    if (firstQueryRef !== -1) {
      const insertPos = firstQueryRef;
      const queryRef = `...${importName}.resolvers.queries,\n    `;
      newContent = newContent.substring(0, insertPos) + queryRef + newContent.substring(insertPos);
    }
  }

  // Add to Mutation resolvers
  const mutationMarker = 'Mutation: {';
  const mutationIndex = newContent.indexOf(mutationMarker);
  if (mutationIndex !== -1) {
    const firstMutationRef = newContent.indexOf('...', mutationIndex);
    if (firstMutationRef !== -1) {
      const insertPos = firstMutationRef;
      const mutationRef = `...${importName}.resolvers.mutations,\n    `;
      newContent = newContent.substring(0, insertPos) + mutationRef + newContent.substring(insertPos);
    }
  }

  fs.writeFileSync(resolversPath, newContent, 'utf-8');
  return true;
}

/**
 * Append to client queries.ts file
 * @param {string} queriesPath - Path to queries.ts
 * @param {string} queryCode - Query code to append
 */
export function appendClientQueries(queriesPath, queryCode) {
  if (!fs.existsSync(queriesPath)) {
    throw new Error(`queries.ts not found at ${queriesPath}`);
  }

  const content = fs.readFileSync(queriesPath, 'utf-8');
  const newContent = content + '\n' + queryCode;
  
  fs.writeFileSync(queriesPath, newContent, 'utf-8');
  return true;
}

/**
 * Append to client mutations.ts file
 * @param {string} mutationsPath - Path to mutations.ts
 * @param {string} mutationCode - Mutation code to append
 */
export function appendClientMutations(mutationsPath, mutationCode) {
  if (!fs.existsSync(mutationsPath)) {
    throw new Error(`mutations.ts not found at ${mutationsPath}`);
  }

  const content = fs.readFileSync(mutationsPath, 'utf-8');
  const newContent = content + '\n' + mutationCode;
  
  fs.writeFileSync(mutationsPath, newContent, 'utf-8');
  return true;
}







