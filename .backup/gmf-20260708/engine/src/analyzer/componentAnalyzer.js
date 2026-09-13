import fs from 'fs';
import path from 'path';

/**
 * Component Pattern Analyzer
 * Scans existing React Native components to extract patterns and conventions
 */
export class ComponentAnalyzer {
  constructor(config) {
    this.config = config;
    this.viewsPath = path.resolve(
      process.cwd(),
      config.client.root,
      config.client.components
    );
    this.patterns = null;
  }

  /**
   * Analyze components and extract patterns
   * @returns {Object} Pattern analysis results
   */
  analyze() {
    if (this.patterns) {
      return this.patterns; // Return cached results
    }

    const components = this.scanComponents();
    
    this.patterns = {
      components: components.map(c => c.name),
      componentCount: components.length,
      namingConvention: this.detectNamingConvention(components),
      fileExtension: this.detectFileExtension(components),
      importStyle: this.detectImportStyle(components),
      stylePatterns: this.detectStylePatterns(components),
      componentStructure: this.detectComponentStructure(components),
      commonImports: this.extractCommonImports(components),
      suggestions: this.generateSuggestions(components),
    };

    return this.patterns;
  }

  /**
   * Scan components directory
   * @returns {Array} List of components
   */
  scanComponents() {
    if (!fs.existsSync(this.viewsPath)) {
      return [];
    }

    const components = [];
    const entries = fs.readdirSync(this.viewsPath, { withFileTypes: true });

    for (const entry of entries) {
      if (entry.isFile() && (entry.name.endsWith('.tsx') || entry.name.endsWith('.ts') || entry.name.endsWith('.jsx') || entry.name.endsWith('.js'))) {
        const componentPath = path.join(this.viewsPath, entry.name);
        const content = this.readComponentSafely(componentPath);
        
        components.push({
          name: entry.name,
          path: componentPath,
          content,
          extension: path.extname(entry.name),
        });
      }
    }

    return components;
  }

  /**
   * Read component file safely
   * @param {string} filePath - Path to component
   * @returns {string} File content or empty string
   */
  readComponentSafely(filePath) {
    try {
      return fs.readFileSync(filePath, 'utf-8');
    } catch (error) {
      return '';
    }
  }

  /**
   * Detect naming convention
   * @param {Array} components - Component list
   * @returns {string} Naming convention
   */
  detectNamingConvention(components) {
    if (components.length === 0) return 'PascalCase';

    // Check first character of filenames (without extension)
    const firstComponent = path.basename(components[0].name, components[0].extension);
    if (firstComponent[0] === firstComponent[0].toUpperCase()) {
      return 'PascalCase';
    }
    return 'camelCase';
  }

  /**
   * Detect file extension preference
   * @param {Array} components - Component list
   * @returns {string} Preferred extension
   */
  detectFileExtension(components) {
    if (components.length === 0) return '.tsx';

    const extensions = components.map(c => c.extension);
    const tsxCount = extensions.filter(e => e === '.tsx').length;
    const jsxCount = extensions.filter(e => e === '.jsx').length;
    const tsCount = extensions.filter(e => e === '.ts').length;

    if (tsxCount > jsxCount) return '.tsx';
    if (jsxCount > 0) return '.jsx';
    if (tsCount > 0) return '.ts';
    return '.tsx'; // Default
  }

  /**
   * Detect import style (relative vs absolute)
   * @param {Array} components - Component list
   * @returns {string} Import style
   */
  detectImportStyle(components) {
    if (components.length === 0) return 'relative';

    let relativeCount = 0;
    let absoluteCount = 0;

    for (const component of components) {
      const imports = component.content.match(/import .+ from ['"](.+)['"]/g) || [];
      for (const imp of imports) {
        if (imp.includes('./') || imp.includes('../')) {
          relativeCount++;
        } else {
          absoluteCount++;
        }
      }
    }

    return relativeCount > absoluteCount ? 'relative' : 'absolute';
  }

  /**
   * Detect StyleSheet patterns
   * @param {Array} components - Component list
   * @returns {Object} Style patterns
   */
  detectStylePatterns(components) {
    let usesStyleSheet = false;
    let usesInlineStyles = false;
    let usesStyledComponents = false;

    for (const component of components) {
      if (component.content.includes('StyleSheet.create')) usesStyleSheet = true;
      if (component.content.includes('style={{')) usesInlineStyles = true;
      if (component.content.includes('styled.')) usesStyledComponents = true;
    }

    return {
      usesStyleSheet,
      usesInlineStyles,
      usesStyledComponents,
      preferred: usesStyleSheet ? 'StyleSheet' : 'inline',
    };
  }

  /**
   * Detect component structure patterns
   * @param {Array} components - Component list
   * @returns {Object} Structure patterns
   */
  detectComponentStructure(components) {
    let usesFunctional = false;
    let usesHooks = false;
    let usesTypeScript = false;

    for (const component of components) {
      if (component.content.includes('const ') && component.content.includes('=> {')) {
        usesFunctional = true;
      }
      if (component.content.includes('useState') || component.content.includes('useEffect')) {
        usesHooks = true;
      }
      if (component.extension === '.tsx' || component.extension === '.ts') {
        usesTypeScript = true;
      }
    }

    return {
      usesFunctional,
      usesHooks,
      usesTypeScript,
      preferredStyle: usesFunctional ? 'functional' : 'class',
    };
  }

  /**
   * Extract common imports
   * @param {Array} components - Component list
   * @returns {Array} Common imports
   */
  extractCommonImports(components) {
    const importFrequency = {};

    for (const component of components) {
      const imports = component.content.match(/import .+ from ['"]([^'"]+)['"]/g) || [];
      for (const imp of imports) {
        const match = imp.match(/from ['"]([^'"]+)['"]/);
        if (match) {
          const module = match[1];
          importFrequency[module] = (importFrequency[module] || 0) + 1;
        }
      }
    }

    // Get most common imports
    const commonImports = Object.entries(importFrequency)
      .filter(([_, count]) => count >= Math.min(3, components.length / 2))
      .map(([module, _]) => module)
      .slice(0, 10);

    return commonImports;
  }

  /**
   * Generate suggestions based on patterns
   * @param {Array} components - Component list
   * @returns {Object} Suggestions
   */
  generateSuggestions(components) {
    return {
      namingConvention: this.detectNamingConvention(components),
      fileExtension: this.detectFileExtension(components),
      importStyle: this.detectImportStyle(components),
      styleApproach: this.detectStylePatterns(components).preferred,
      componentType: this.detectComponentStructure(components).preferredStyle,
      commonImports: this.extractCommonImports(components),
    };
  }

  /**
   * Clear cached patterns
   */
  clearCache() {
    this.patterns = null;
  }
}






