import { GraphQLAnalyzer } from './graphqlAnalyzer.js';
import { ComponentAnalyzer } from './componentAnalyzer.js';

/**
 * Pattern Analyzer - Combines GraphQL and Component pattern analysis
 */
export class PatternAnalyzer {
  constructor(config) {
    this.config = config;
    this.graphqlAnalyzer = new GraphQLAnalyzer(config);
    this.componentAnalyzer = new ComponentAnalyzer(config);
    this.cache = {
      graphql: null,
      component: null,
      timestamp: null,
    };
    this.cacheTimeout = 5 * 60 * 1000; // 5 minutes
  }

  /**
   * Analyze both GraphQL and Component patterns
   * @param {boolean} forceRefresh - Force cache refresh
   * @returns {Object} Combined analysis results
   */
  analyze(forceRefresh = false) {
    const now = Date.now();
    
    // Return cached results if valid
    if (!forceRefresh && this.cache.timestamp && (now - this.cache.timestamp) < this.cacheTimeout) {
      return {
        graphql: this.cache.graphql,
        component: this.cache.component,
        cached: true,
        timestamp: this.cache.timestamp,
      };
    }

    // Perform fresh analysis
    const graphqlPatterns = this.graphqlAnalyzer.analyze();
    const componentPatterns = this.componentAnalyzer.analyze();

    // Update cache
    this.cache = {
      graphql: graphqlPatterns,
      component: componentPatterns,
      timestamp: now,
    };

    return {
      graphql: graphqlPatterns,
      component: componentPatterns,
      cached: false,
      timestamp: now,
    };
  }

  /**
   * Analyze only GraphQL patterns
   * @returns {Object} GraphQL patterns
   */
  analyzeGraphQL() {
    return this.graphqlAnalyzer.analyze();
  }

  /**
   * Analyze only Component patterns
   * @returns {Object} Component patterns
   */
  analyzeComponents() {
    return this.componentAnalyzer.analyze();
  }

  /**
   * Generate field suggestions based on entity name and description
   * @param {string} entityName - Entity name
   * @param {string} description - Feature description
   * @returns {Array} Suggested fields
   */
  generateFieldSuggestions(entityName, description) {
    const suggestions = [];
    const lowerEntity = entityName.toLowerCase();
    const lowerDesc = description.toLowerCase();

    // Always suggest ID field first
    suggestions.push({
      name: 'id',
      type: 'ID (UUID)',
      nullable: false,
      reason: 'Primary key (required for all entities)',
      priority: 1,
    });

    // Common field suggestions based on keywords
    const fieldKeywords = {
      title: { keywords: ['title', 'name', 'label'], type: 'String', nullable: false },
      description: { keywords: ['description', 'content', 'body', 'text'], type: 'String', nullable: true },
      status: { keywords: ['status', 'state'], type: 'Enum', nullable: false, enumValues: ['PENDING', 'ACTIVE', 'COMPLETED'] },
      completed: { keywords: ['completed', 'done', 'finished'], type: 'Boolean', nullable: false, defaultValue: 'false' },
      userId: { keywords: ['user', 'owner', 'author', 'creator'], type: 'Foreign Key (UUID)', nullable: false, references: { model: 'Users', key: 'id' } },
      email: { keywords: ['email', 'contact'], type: 'String', nullable: false },
      phone: { keywords: ['phone', 'mobile', 'telephone'], type: 'String', nullable: true },
      price: { keywords: ['price', 'cost', 'amount'], type: 'Float', nullable: false },
      quantity: { keywords: ['quantity', 'count', 'number'], type: 'Int', nullable: false, defaultValue: '0' },
      dueDate: { keywords: ['due', 'deadline', 'expire'], type: 'Date', nullable: true },
      publishedAt: { keywords: ['published', 'release'], type: 'Date', nullable: true },
    };

    // Check description and entity name for keywords
    let priority = 2;
    for (const [fieldName, config] of Object.entries(fieldKeywords)) {
      const found = config.keywords.some(kw =>
        lowerDesc.includes(kw) || lowerEntity.includes(kw)
      );

      if (found) {
        const suggestion = {
          name: fieldName,
          type: config.type,
          nullable: config.nullable,
          priority: priority++,
          reason: `Detected "${config.keywords[0]}" in description`,
        };

        if (config.defaultValue) suggestion.defaultValue = config.defaultValue;
        if (config.enumValues) suggestion.enumValues = config.enumValues;
        if (config.references) suggestion.references = config.references;

        suggestions.push(suggestion);
      }
    }

    // Add common timestamp fields
    suggestions.push({
      name: 'createdAt',
      type: 'Date',
      nullable: false,
      reason: 'Track creation time (common practice)',
      priority: 100,
    });

    suggestions.push({
      name: 'updatedAt',
      type: 'Date',
      nullable: false,
      reason: 'Track last update time (common practice)',
      priority: 101,
    });

    // Sort by priority
    return suggestions.sort((a, b) => a.priority - b.priority);
  }

  /**
   * Generate component suggestions based on patterns
   * @param {string} componentName - Component name
   * @returns {Object} Component generation suggestions
   */
  generateComponentSuggestions(componentName) {
    const componentPatterns = this.analyzeComponents();

    return {
      fileName: this.formatComponentName(componentName, componentPatterns.namingConvention),
      fileExtension: componentPatterns.fileExtension,
      importStyle: componentPatterns.importStyle,
      useStyleSheet: componentPatterns.stylePatterns.usesStyleSheet,
      useFunctional: componentPatterns.componentStructure.usesFunctional,
      useTypeScript: componentPatterns.componentStructure.usesTypeScript,
      commonImports: componentPatterns.commonImports,
    };
  }

  /**
   * Format component name according to convention
   * @param {string} name - Component name
   * @param {string} convention - Naming convention
   * @returns {string} Formatted name
   */
  formatComponentName(name, convention) {
    if (convention === 'PascalCase') {
      return name.charAt(0).toUpperCase() + name.slice(1);
    }
    return name.charAt(0).toLowerCase() + name.slice(1);
  }

  /**
   * Clear all caches
   */
  clearCache() {
    this.cache = {
      graphql: null,
      component: null,
      timestamp: null,
    };
    this.graphqlAnalyzer.clearCache();
    this.componentAnalyzer.clearCache();
  }
}

export { GraphQLAnalyzer, ComponentAnalyzer };






