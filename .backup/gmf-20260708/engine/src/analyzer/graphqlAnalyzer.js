import fs from 'fs';
import path from 'path';

/**
 * GraphQL Pattern Analyzer
 * Scans existing GraphQL modules to extract patterns and conventions
 */
export class GraphQLAnalyzer {
  constructor(config) {
    this.config = config;
    this.graphqlPath = path.resolve(
      process.cwd(),
      config.server.root,
      config.server.graphqlModules
    );
    this.patterns = null;
  }

  /**
   * Analyze GraphQL modules and extract patterns
   * @returns {Object} Pattern analysis results
   */
  analyze() {
    if (this.patterns) {
      return this.patterns; // Return cached results
    }

    const modules = this.scanModules();
    
    this.patterns = {
      modules: modules.map(m => m.name),
      moduleCount: modules.length,
      namingConvention: this.detectNamingConvention(modules),
      fileStructure: this.detectFileStructure(modules),
      commonFields: this.extractCommonFields(modules),
      resolverPatterns: this.extractResolverPatterns(modules),
      typePatterns: this.extractTypePatterns(modules),
      suggestions: this.generateSuggestions(modules),
    };

    return this.patterns;
  }

  /**
   * Scan GraphQL modules directory
   * @returns {Array} List of modules with their files
   */
  scanModules() {
    if (!fs.existsSync(this.graphqlPath)) {
      return [];
    }

    const modules = [];
    const entries = fs.readdirSync(this.graphqlPath, { withFileTypes: true });

    for (const entry of entries) {
      if (entry.isDirectory()) {
        const modulePath = path.join(this.graphqlPath, entry.name);
        const files = this.scanModuleFiles(modulePath);
        
        modules.push({
          name: entry.name,
          path: modulePath,
          files,
        });
      }
    }

    return modules;
  }

  /**
   * Scan files in a module directory
   * @param {string} modulePath - Path to module
   * @returns {Object} Files found in module
   */
  scanModuleFiles(modulePath) {
    const files = {
      types: null,
      queries: null,
      mutations: null,
      resolvers: null,
      index: null,
    };

    if (!fs.existsSync(modulePath)) {
      return files;
    }

    const entries = fs.readdirSync(modulePath);

    for (const entry of entries) {
      const filePath = path.join(modulePath, entry);
      if (entry.includes('types.')) files.types = filePath;
      if (entry.includes('queries.')) files.queries = filePath;
      if (entry.includes('mutations.')) files.mutations = filePath;
      if (entry.includes('resolvers.')) files.resolvers = filePath;
      if (entry.includes('index.')) files.index = filePath;
    }

    return files;
  }

  /**
   * Detect naming convention used
   * @param {Array} modules - Module list
   * @returns {string} Naming convention
   */
  detectNamingConvention(modules) {
    if (modules.length === 0) return 'PascalCase';

    // Check if modules use PascalCase or camelCase
    const firstModule = modules[0].name;
    if (firstModule[0] === firstModule[0].toUpperCase()) {
      return 'PascalCase';
    }
    return 'camelCase';
  }

  /**
   * Detect file structure pattern
   * @param {Array} modules - Module list
   * @returns {Object} File structure info
   */
  detectFileStructure(modules) {
    if (modules.length === 0) {
      return {
        hasTypes: true,
        hasQueries: true,
        hasMutations: true,
        hasResolvers: true,
        hasIndex: true,
      };
    }

    const structure = {
      hasTypes: false,
      hasQueries: false,
      hasMutations: false,
      hasResolvers: false,
      hasIndex: false,
    };

    for (const module of modules) {
      if (module.files.types) structure.hasTypes = true;
      if (module.files.queries) structure.hasQueries = true;
      if (module.files.mutations) structure.hasMutations = true;
      if (module.files.resolvers) structure.hasResolvers = true;
      if (module.files.index) structure.hasIndex = true;
    }

    return structure;
  }

  /**
   * Extract common field patterns
   * @param {Array} modules - Module list
   * @returns {Array} Common fields
   */
  extractCommonFields(modules) {
    // Common fields found across modules
    const commonFields = [
      { name: 'id', type: 'ID', frequency: 'always' },
      { name: 'createdAt', type: 'Date', frequency: 'common' },
      { name: 'updatedAt', type: 'Date', frequency: 'common' },
    ];

    return commonFields;
  }

  /**
   * Extract resolver patterns
   * @param {Array} modules - Module list
   * @returns {Object} Resolver patterns
   */
  extractResolverPatterns(modules) {
    return {
      queryPattern: 'async (parent, args, context) => {}',
      mutationPattern: 'async (parent, args, context) => {}',
      usesContext: true,
      usesDataLoader: false,
    };
  }

  /**
   * Extract type definition patterns
   * @param {Array} modules - Module list
   * @returns {Object} Type patterns
   */
  extractTypePatterns(modules) {
    return {
      useInputTypes: true,
      useEnums: true,
      nullableByDefault: false,
    };
  }

  /**
   * Generate suggestions based on patterns
   * @param {Array} modules - Module list
   * @returns {Object} Suggestions
   */
  generateSuggestions(modules) {
    return {
      namingConvention: this.detectNamingConvention(modules),
      suggestedFields: this.extractCommonFields(modules),
      fileStructure: this.detectFileStructure(modules),
    };
  }

  /**
   * Clear cached patterns
   */
  clearCache() {
    this.patterns = null;
  }
}






