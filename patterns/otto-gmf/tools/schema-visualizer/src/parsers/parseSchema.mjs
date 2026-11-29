/**
 * Schema parser for an otto-gmf server role
 * 
 * Parses GraphQL types and Sequelize models to generate 
 * graph data for the force-directed visualization.
 * 
 * Outputs three JSON files:
 * 1. graphql-only.json - Just GraphQL types and their relationships
 * 2. graphql-models.json - GraphQL types + Sequelize models
 * 3. full-stack.json - DB tables → Models → GraphQL types
 */

import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rolesScript = path.resolve(__dirname, '../../../../scripts/resolve-roles.mjs');
const rolesRaw = spawnSync(process.execPath, [rolesScript], { encoding: 'utf8', env: process.env });
if (rolesRaw.status !== 0) {
  console.error(rolesRaw.stderr || 'could not resolve otto.config.json roles');
  process.exit(rolesRaw.status || 1);
}
const roles = JSON.parse(rolesRaw.stdout);
const rootDir = roles.repoRoot;
const serverDir = path.join(rootDir, roles.server, 'src');
const outputDir = path.join(__dirname, '../../public/data');

// Ensure output directory exists
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

// Color schemes for different node types
const COLORS = {
  graphqlType: '#FF6B6B',      // Coral red
  graphqlInput: '#4ECDC4',     // Teal
  graphqlEnum: '#FFE66D',      // Yellow
  graphqlScalar: '#95E1D3',    // Light green
  graphqlQuery: '#A8E6CF',     // Mint
  graphqlMutation: '#DDA0DD',  // Plum
  graphqlSubscription: '#98D8C8', // Seafoam
  sequelizeModel: '#7B68EE',   // Medium slate blue
  dbTable: '#45B7D1',          // Sky blue
};

// Node sizes by type
const SIZES = {
  graphqlType: 12,
  graphqlInput: 8,
  graphqlEnum: 6,
  graphqlScalar: 4,
  graphqlQuery: 10,
  graphqlMutation: 10,
  graphqlSubscription: 8,
  sequelizeModel: 14,
  dbTable: 16,
};

/**
 * Parse GraphQL type definitions from .mts files
 */
function parseGraphQLTypes() {
  const graphqlDir = path.join(serverDir, 'graphql');
  const nodes = [];
  const links = [];
  const typeFieldsMap = new Map(); // Store fields for each type

  // Find all types.mts files
  const domains = fs.readdirSync(graphqlDir).filter(dir => {
    const dirPath = path.join(graphqlDir, dir);
    return fs.statSync(dirPath).isDirectory() && fs.existsSync(path.join(dirPath, 'types.mts'));
  });

  // Also process queries.mts and mutations.mts for each domain
  domains.forEach(domain => {
    const typesPath = path.join(graphqlDir, domain, 'types.mts');
    const queriesPath = path.join(graphqlDir, domain, 'queries.mts');
    const mutationsPath = path.join(graphqlDir, domain, 'mutations.mts');

    // Parse types
    if (fs.existsSync(typesPath)) {
      const content = fs.readFileSync(typesPath, 'utf8');
      parseGraphQLContent(content, domain, nodes, links, typeFieldsMap);
    }

    // Parse queries
    if (fs.existsSync(queriesPath)) {
      const content = fs.readFileSync(queriesPath, 'utf8');
      parseQueryMutationContent(content, domain, 'Query', nodes, links, typeFieldsMap);
    }

    // Parse mutations
    if (fs.existsSync(mutationsPath)) {
      const content = fs.readFileSync(mutationsPath, 'utf8');
      parseQueryMutationContent(content, domain, 'Mutation', nodes, links, typeFieldsMap);
    }
  });

  return { nodes, links, typeFieldsMap };
}

/**
 * Parse GraphQL SDL content
 */
function parseGraphQLContent(content, domain, nodes, links, typeFieldsMap) {
  // Remove template literal wrappers
  const sdl = content
    .replace(/export\s+const\s+\w+\s*=\s*`#graphql/g, '')
    .replace(/`;?\s*$/g, '');

  // Parse types
  const typeRegex = /type\s+(\w+)\s*\{([^}]+)\}/g;
  let match;
  while ((match = typeRegex.exec(sdl)) !== null) {
    const typeName = match[1];
    const typeBody = match[2];
    
    if (!nodes.find(n => n.id === typeName && n.type === 'graphqlType')) {
      nodes.push({
        id: typeName,
        label: typeName,
        type: 'graphqlType',
        domain,
        color: COLORS.graphqlType,
        size: SIZES.graphqlType,
      });
    }

    const fields = parseFields(typeBody);
    typeFieldsMap.set(typeName, fields);

    // Create links for field types
    fields.forEach(field => {
      const targetType = extractBaseType(field.type);
      if (targetType && targetType !== typeName && !isScalar(targetType)) {
        links.push({
          source: typeName,
          target: targetType,
          label: field.name,
          type: 'field',
        });
      }
    });
  }

  // Parse inputs
  const inputRegex = /input\s+(\w+)\s*\{([^}]+)\}/g;
  while ((match = inputRegex.exec(sdl)) !== null) {
    const inputName = match[1];
    const inputBody = match[2];
    
    if (!nodes.find(n => n.id === inputName)) {
      nodes.push({
        id: inputName,
        label: inputName,
        type: 'graphqlInput',
        domain,
        color: COLORS.graphqlInput,
        size: SIZES.graphqlInput,
      });
    }

    const fields = parseFields(inputBody);
    typeFieldsMap.set(inputName, fields);
  }

  // Parse enums
  const enumRegex = /enum\s+(\w+)\s*\{([^}]+)\}/g;
  while ((match = enumRegex.exec(sdl)) !== null) {
    const enumName = match[1];
    const enumBody = match[2];
    
    if (!nodes.find(n => n.id === enumName)) {
      const values = enumBody.split('\n')
        .map(v => v.trim())
        .filter(v => v && !v.startsWith('#'));
      
      nodes.push({
        id: enumName,
        label: enumName,
        type: 'graphqlEnum',
        domain,
        color: COLORS.graphqlEnum,
        size: SIZES.graphqlEnum,
        values,
      });
    }
  }

  // Parse scalars
  const scalarRegex = /scalar\s+(\w+)/g;
  while ((match = scalarRegex.exec(sdl)) !== null) {
    const scalarName = match[1];
    if (!nodes.find(n => n.id === scalarName)) {
      nodes.push({
        id: scalarName,
        label: scalarName,
        type: 'graphqlScalar',
        domain,
        color: COLORS.graphqlScalar,
        size: SIZES.graphqlScalar,
      });
    }
  }
}

/**
 * Parse query/mutation content
 */
function parseQueryMutationContent(content, domain, opType, nodes, links, typeFieldsMap) {
  // Extract the template literal content
  const templateMatch = content.match(/`([^`]+)`/s);
  if (!templateMatch) return;

  const sdl = templateMatch[1];
  
  // Parse each query/mutation
  const opRegex = /(\w+)(?:\(([^)]*)\))?\s*:\s*([^\n]+)/g;
  let match;
  
  while ((match = opRegex.exec(sdl)) !== null) {
    const opName = match[1];
    const args = match[2] || '';
    const returnType = match[3].trim();
    
    // Skip if it's just a comment or empty
    if (opName.startsWith('#') || !returnType) continue;

    const nodeId = `${opType}_${opName}`;
    const nodeType = opType === 'Query' ? 'graphqlQuery' : 'graphqlMutation';
    
    if (!nodes.find(n => n.id === nodeId)) {
      nodes.push({
        id: nodeId,
        label: opName,
        type: nodeType,
        domain,
        color: opType === 'Query' ? COLORS.graphqlQuery : COLORS.graphqlMutation,
        size: SIZES[nodeType],
        returnType: returnType.replace(/!/g, '').replace(/\[|\]/g, ''),
      });

      // Link to return type
      const baseReturnType = extractBaseType(returnType);
      if (baseReturnType && !isScalar(baseReturnType)) {
        links.push({
          source: nodeId,
          target: baseReturnType,
          label: 'returns',
          type: 'operation',
        });
      }

      // Parse arguments and link to input types
      if (args) {
        const argTypes = args.match(/\w+:\s*([^\s,!]+)/g) || [];
        argTypes.forEach(arg => {
          const typeMatch = arg.match(/:\s*(\w+)/);
          if (typeMatch) {
            const argType = typeMatch[1];
            if (!isScalar(argType)) {
              links.push({
                source: nodeId,
                target: argType,
                label: 'input',
                type: 'argument',
              });
            }
          }
        });
      }
    }
  }
}

/**
 * Parse field definitions
 */
function parseFields(body) {
  const fields = [];
  const lines = body.split('\n');
  
  lines.forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    
    const match = trimmed.match(/(\w+)(?:\([^)]*\))?\s*:\s*(.+)/);
    if (match) {
      fields.push({
        name: match[1],
        type: match[2].trim(),
      });
    }
  });
  
  return fields;
}

/**
 * Extract base type from GraphQL type (removes [], !, etc.)
 */
function extractBaseType(typeStr) {
  return typeStr.replace(/[\[\]!]/g, '').trim();
}

/**
 * Check if type is a scalar
 */
function isScalar(typeName) {
  const scalars = ['String', 'Int', 'Float', 'Boolean', 'ID', 'Date', 'JSON'];
  return scalars.includes(typeName);
}

/**
 * Parse Sequelize models
 */
function parseSequelizeModels() {
  const modelsDir = path.join(serverDir, 'models');
  const nodes = [];
  const links = [];
  const modelAttributesMap = new Map();

  // Read init-models.ts for relationships
  const initModelsPath = path.join(modelsDir, 'init-models.ts');
  const initContent = fs.readFileSync(initModelsPath, 'utf8');

  // Parse model files
  const modelFiles = fs.readdirSync(modelsDir)
    .filter(f => f.endsWith('.ts') && 
                 !f.includes('init-models') && 
                 !f.includes('index') && 
                 !f.includes('SequelizeMeta') &&
                 !f.startsWith('XDev_'));

  modelFiles.forEach(file => {
    const modelPath = path.join(modelsDir, file);
    const content = fs.readFileSync(modelPath, 'utf8');
    
    // Extract model name
    const modelNameMatch = content.match(/export\s+class\s+(\w+)\s+extends\s+Model/);
    if (!modelNameMatch) return;
    
    const modelName = modelNameMatch[1];
    
    // Extract table name
    const tableNameMatch = content.match(/tableName:\s*['"](\w+)['"]/);
    const tableName = tableNameMatch ? tableNameMatch[1] : modelName;
    
    // Extract attributes
    const attributesMatch = content.match(/interface\s+\w+Attributes\s*\{([^}]+)\}/s);
    const attributes = [];
    
    if (attributesMatch) {
      const attrContent = attributesMatch[1];
      const attrLines = attrContent.split('\n');
      attrLines.forEach(line => {
        const match = line.trim().match(/^(\w+)\??\s*:\s*(.+);?$/);
        if (match && !match[0].includes('=>')) {
          attributes.push({
            name: match[1],
            type: match[2].replace(/;$/, '').trim(),
          });
        }
      });
    }
    
    modelAttributesMap.set(modelName, attributes);
    
    nodes.push({
      id: modelName,
      label: modelName,
      type: 'sequelizeModel',
      tableName,
      color: COLORS.sequelizeModel,
      size: SIZES.sequelizeModel,
      attributes,
    });
  });

  // Parse relationships from init-models.ts
  const relationshipRegex = /(\w+)\.(belongsTo|hasMany|hasOne)\((\w+),\s*\{[^}]*as:\s*['"](\w+)['"]/g;
  let match;
  
  while ((match = relationshipRegex.exec(initContent)) !== null) {
    const sourceModel = match[1];
    const relationType = match[2];
    const targetModel = match[3];
    const alias = match[4];
    
    links.push({
      source: sourceModel,
      target: targetModel,
      label: alias,
      type: relationType,
    });
  }

  return { nodes, links, modelAttributesMap };
}

/**
 * Create database table nodes and links to models
 */
function createDBTableNodes(modelData) {
  const nodes = [];
  const links = [];
  
  modelData.nodes.forEach(model => {
    const tableNode = {
      id: `DB_${model.tableName}`,
      label: model.tableName,
      type: 'dbTable',
      color: COLORS.dbTable,
      size: SIZES.dbTable,
      columns: model.attributes,
    };
    
    nodes.push(tableNode);
    
    // Link table to model
    links.push({
      source: tableNode.id,
      target: model.id,
      label: 'maps to',
      type: 'tableToModel',
    });
  });
  
  return { nodes, links };
}

/**
 * Create links between GraphQL types and Sequelize models
 */
function createGraphQLToModelLinks(graphqlData, modelData) {
  const links = [];
  const graphqlNodeIds = new Set(graphqlData.nodes.map(n => n.id));
  const modelNodeIds = new Set(modelData.nodes.map(n => n.id));
  
  // Try to match by similar names
  modelData.nodes.forEach(model => {
    // Common patterns: Model name matches Type name
    // e.g., Drafts model -> Draft type, Teams model -> Team type
    const potentialTypeNames = [
      model.id,
      model.id.replace(/s$/, ''),  // Remove trailing 's'
      model.id.replace(/ies$/, 'y'), // Replace 'ies' with 'y'
    ];
    
    potentialTypeNames.forEach(typeName => {
      if (graphqlNodeIds.has(typeName)) {
        links.push({
          source: model.id,
          target: typeName,
          label: 'exposes',
          type: 'modelToGraphQL',
        });
      }
    });
  });
  
  return links;
}

/**
 * Deduplicate links
 */
function deduplicateLinks(links) {
  const seen = new Set();
  return links.filter(link => {
    const key = `${link.source}-${link.target}-${link.type}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Filter out nodes without any connections (for cleaner graphs)
 */
function filterConnectedGraph(nodes, links) {
  const connectedNodeIds = new Set();
  links.forEach(link => {
    connectedNodeIds.add(typeof link.source === 'object' ? link.source.id : link.source);
    connectedNodeIds.add(typeof link.target === 'object' ? link.target.id : link.target);
  });
  
  // Only filter if we have connections, otherwise keep all
  if (connectedNodeIds.size === 0) return { nodes, links };
  
  return {
    nodes: nodes.filter(n => connectedNodeIds.has(n.id)),
    links,
  };
}

/**
 * Main execution
 */
function main() {
  console.log('🔍 Parsing GraphQL types...');
  const graphqlData = parseGraphQLTypes();
  console.log(`   Found ${graphqlData.nodes.length} GraphQL nodes`);

  console.log('🔍 Parsing Sequelize models...');
  const modelData = parseSequelizeModels();
  console.log(`   Found ${modelData.nodes.length} Sequelize models`);

  console.log('🔗 Creating database table nodes...');
  const dbData = createDBTableNodes(modelData);
  console.log(`   Created ${dbData.nodes.length} database table nodes`);

  console.log('🔗 Creating GraphQL to Model links...');
  const graphqlToModelLinks = createGraphQLToModelLinks(graphqlData, modelData);
  console.log(`   Created ${graphqlToModelLinks.length} GraphQL-Model links`);

  // 1. GraphQL Only
  const graphqlOnly = filterConnectedGraph(
    graphqlData.nodes,
    deduplicateLinks(graphqlData.links.filter(l => l.target && graphqlData.nodes.find(n => n.id === l.target)))
  );
  
  // 2. GraphQL + Models
  const graphqlModels = {
    nodes: [...graphqlData.nodes, ...modelData.nodes],
    links: deduplicateLinks([
      ...graphqlData.links.filter(l => graphqlData.nodes.find(n => n.id === l.target)),
      ...modelData.links,
      ...graphqlToModelLinks,
    ]),
  };

  // 3. Full Stack (DB → Models → GraphQL)
  const fullStack = {
    nodes: [...dbData.nodes, ...modelData.nodes, ...graphqlData.nodes],
    links: deduplicateLinks([
      ...dbData.links,
      ...modelData.links,
      ...graphqlToModelLinks,
      ...graphqlData.links.filter(l => graphqlData.nodes.find(n => n.id === l.target)),
    ]),
  };

  // Write output files
  console.log('\n📁 Writing output files...');
  
  fs.writeFileSync(
    path.join(outputDir, 'graphql-only.json'),
    JSON.stringify(graphqlOnly, null, 2)
  );
  console.log('   ✅ graphql-only.json');

  fs.writeFileSync(
    path.join(outputDir, 'graphql-models.json'),
    JSON.stringify(graphqlModels, null, 2)
  );
  console.log('   ✅ graphql-models.json');

  fs.writeFileSync(
    path.join(outputDir, 'full-stack.json'),
    JSON.stringify(fullStack, null, 2)
  );
  console.log('   ✅ full-stack.json');

  // Write summary
  const summary = {
    generated: new Date().toISOString(),
    counts: {
      graphqlOnly: { nodes: graphqlOnly.nodes.length, links: graphqlOnly.links.length },
      graphqlModels: { nodes: graphqlModels.nodes.length, links: graphqlModels.links.length },
      fullStack: { nodes: fullStack.nodes.length, links: fullStack.links.length },
    },
  };
  
  fs.writeFileSync(
    path.join(outputDir, 'summary.json'),
    JSON.stringify(summary, null, 2)
  );

  console.log('\n✨ Schema parsing complete!');
  console.log(`   GraphQL Only: ${graphqlOnly.nodes.length} nodes, ${graphqlOnly.links.length} links`);
  console.log(`   GraphQL + Models: ${graphqlModels.nodes.length} nodes, ${graphqlModels.links.length} links`);
  console.log(`   Full Stack: ${fullStack.nodes.length} nodes, ${fullStack.links.length} links`);
}

main();

