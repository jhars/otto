import { PatternAnalyzer } from '../analyzer/index.js';
import { StateSnapshot } from '../state/StateSnapshot.js';
import { handleGenerationTool } from './generation.js';
import { handleCodegenTool } from './codegen.js';

/**
 * Create build feature wizard tool definition
 * @returns {Object} Tool definition
 */
export function createBuildFeatureWizard() {
  return {
    name: 'gql_build_feature',
    description: 'Guided wizard to build a full-stack feature from description to generated code. No need to know predecessor commands - the wizard will guide you through each step with smart suggestions.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['start', 'continue', 'add_field', 'remove_field', 'confirm', 'generate'],
          description: 'Action to perform: start (new feature), continue (next step), add_field (add to schema), remove_field (remove from schema), confirm (lock schema), generate (create files)',
        },
        input: {
          type: 'object',
          description: 'Input data for the current action',
          properties: {
            description: {
              type: 'string',
              description: 'Feature description (for start action)',
            },
            entityName: {
              type: 'string',
              description: 'Override detected entity name (optional)',
            },
            field: {
              type: 'object',
              description: 'Field definition for add_field action',
              properties: {
                name: { type: 'string' },
                type: { type: 'string' },
                nullable: { type: 'boolean' },
                defaultValue: { type: 'string' },
                enumValues: { type: 'array', items: { type: 'string' } },
                references: {
                  type: 'object',
                  properties: {
                    model: { type: 'string' },
                    key: { type: 'string' },
                  },
                },
              },
            },
            fieldName: {
              type: 'string',
              description: 'Field name to remove (for remove_field action)',
            },
            useSuggestion: {
              type: 'boolean',
              description: 'Whether to use the suggested field (for continue action)',
            },
          },
        },
      },
      required: ['action'],
    },
  };
}

/**
 * Handle build feature wizard calls
 * @param {string} name - Tool name
 * @param {Object} args - Tool arguments
 * @param {Object} context - Server context
 * @returns {Promise<Object>} Tool result
 */
export async function handleBuildFeatureWizard(name, args, context) {
  const { config, sessionManager } = context;
  const session = sessionManager.getSession();
  const analyzer = new PatternAnalyzer(config);

  const action = args.action || 'start';
  const input = args.input || {};

  try {
    switch (action) {
      case 'start':
        return await handleStart(session, sessionManager, analyzer, input);

      case 'continue':
        return await handleContinue(session, sessionManager, analyzer, input);

      case 'add_field':
        return await handleAddField(session, sessionManager, analyzer, input);

      case 'remove_field':
        return await handleRemoveField(session, sessionManager, input);

      case 'confirm':
        return await handleConfirm(session, sessionManager);

      case 'generate':
        return await handleGenerate(session, context);

      default:
        return {
          success: false,
          error: `Unknown action: ${action}`,
        };
    }
  } catch (error) {
    sessionManager.handleError(error, session.currentStep);
    return {
      success: false,
      error: error.message,
      canRecover: true,
      hint: 'Use gql_restore_session to recover from this error',
    };
  }
}

/**
 * Handle start action - begin new feature
 */
async function handleStart(session, sessionManager, analyzer, input) {
  if (!input.description) {
    return {
      success: false,
      step: 1,
      stepName: 'describe',
      progress: '1/6',
      message: 'Welcome to the Feature Builder!',
      prompt: 'Please provide a description of what you want to build (2-5 sentences).',
      examples: [
        'Create a Task feature with title, description, completed status, and due date',
        'Build a Comment system for posts with text, author, and timestamps',
        'Create an Order feature with items, total price, status, and customer',
      ],
      hint: 'Call again with action: "start" and input: { description: "..." }',
    };
  }

  // Create snapshot before starting
  StateSnapshot.create(session, 'wizard-start');

  // Analyze description
  const analysis = analyzeDescription(input.description);
  const entityName = input.entityName || analysis.entityName;

  if (!entityName) {
    return {
      success: false,
      step: 1,
      stepName: 'describe',
      message: 'Could not detect entity name from description.',
      prompt: 'Please provide the entity name explicitly.',
      hint: 'Call again with input: { description: "...", entityName: "YourEntity" }',
    };
  }

  // Generate field suggestions
  const suggestions = analyzer.generateFieldSuggestions(entityName, input.description);

  // Update session
  sessionManager.updateSession({
    feature: {
      name: entityName,
      description: input.description,
      entityName: entityName,
      action: 'new_feature',
    },
    currentStep: 'schema',
    wizardState: {
      step: 2,
      stepName: 'schema',
      suggestions: suggestions,
      currentSuggestionIndex: 0,
    },
  });

  const firstSuggestion = suggestions[0];

  return {
    success: true,
    step: 2,
    stepName: 'schema',
    progress: '2/6',
    message: `Feature "${entityName}" started!`,
    analysis: {
      detectedEntity: entityName,
      detectedOperations: analysis.operations,
      totalSuggestions: suggestions.length,
    },
    currentSuggestion: firstSuggestion,
    prompt: `I suggest adding this field: ${firstSuggestion.name} (${firstSuggestion.type})`,
    reason: firstSuggestion.reason,
    actions: {
      accept: 'Call with action: "continue" and input: { useSuggestion: true }',
      customize: 'Call with action: "add_field" and input: { field: { name, type, ... } }',
      skip: 'Call with action: "continue" and input: { useSuggestion: false }',
    },
  };
}

/**
 * Handle continue action - move to next suggestion or step
 */
async function handleContinue(session, sessionManager, analyzer, input) {
  const wizardState = session.wizardState || {};
  const suggestions = wizardState.suggestions || [];
  let currentIndex = wizardState.currentSuggestionIndex || 0;

  // If user accepted suggestion, add it
  if (input.useSuggestion && suggestions[currentIndex]) {
    const suggestion = suggestions[currentIndex];
    const field = {
      name: suggestion.name,
      type: suggestion.type,
      nullable: suggestion.nullable,
      isPrimaryKey: suggestion.type.includes('ID'),
      isForeignKey: suggestion.type.includes('Foreign Key'),
    };

    if (suggestion.defaultValue) field.defaultValue = suggestion.defaultValue;
    if (suggestion.enumValues) field.enumValues = suggestion.enumValues;
    if (suggestion.references) field.references = suggestion.references;

    session.schema.fields.push(field);
    currentIndex++;
  } else if (input.useSuggestion === false) {
    // User skipped suggestion
    currentIndex++;
  }

  // Check if there are more suggestions
  if (currentIndex < suggestions.length) {
    const nextSuggestion = suggestions[currentIndex];
    
    sessionManager.updateSession({
      schema: session.schema,
      wizardState: {
        ...wizardState,
        currentSuggestionIndex: currentIndex,
      },
    });

    return {
      success: true,
      step: 2,
      stepName: 'schema',
      progress: '2/6',
      message: `Field added: ${suggestions[currentIndex - 1]?.name || 'skipped'}`,
      currentSchema: session.schema.fields,
      currentSuggestion: nextSuggestion,
      prompt: `Next suggestion: ${nextSuggestion.name} (${nextSuggestion.type})`,
      reason: nextSuggestion.reason,
      actions: {
        accept: 'Call with action: "continue" and input: { useSuggestion: true }',
        customize: 'Call with action: "add_field" and input: { field: {...} }',
        skip: 'Call with action: "continue" and input: { useSuggestion: false }',
        done: 'Call with action: "confirm" to finish schema',
      },
    };
  }

  // No more suggestions - prompt for confirmation
  return {
    success: true,
    step: 3,
    stepName: 'review',
    progress: '3/6',
    message: 'All suggestions reviewed!',
    currentSchema: session.schema.fields,
    prompt: 'Review your schema. Add more fields or confirm to proceed.',
    actions: {
      addMore: 'Call with action: "add_field" and input: { field: {...} }',
      remove: 'Call with action: "remove_field" and input: { fieldName: "..." }',
      confirm: 'Call with action: "confirm" to lock schema and proceed',
    },
  };
}

/**
 * Handle add_field action
 */
async function handleAddField(session, sessionManager, analyzer, input) {
  if (!input.field) {
    return {
      success: false,
      message: 'Field definition required',
      hint: 'Provide input: { field: { name, type, nullable, ... } }',
      availableTypes: [
        'ID (UUID)',
        'ID (Int Auto)',
        'String',
        'Int',
        'Float',
        'Boolean',
        'Date',
        'Enum',
        'Foreign Key (UUID)',
        'Foreign Key (Int)',
      ],
    };
  }

  const field = {
    name: input.field.name,
    type: input.field.type,
    nullable: input.field.nullable !== false,
    isPrimaryKey: input.field.type.includes('ID'),
    isForeignKey: input.field.type.includes('Foreign Key'),
  };

  if (input.field.defaultValue) field.defaultValue = input.field.defaultValue;
  if (input.field.enumValues) field.enumValues = input.field.enumValues;
  if (input.field.references) field.references = input.field.references;

  // Validate
  if (session.schema.fields.some(f => f.name === field.name)) {
    return {
      success: false,
      error: `Field "${field.name}" already exists`,
      currentSchema: session.schema.fields,
    };
  }

  // Add field
  session.schema.fields.push(field);
  sessionManager.updateSession({ schema: session.schema });

  return {
    success: true,
    message: `Field "${field.name}" added`,
    currentSchema: session.schema.fields,
    actions: {
      addMore: 'Call with action: "add_field" to add another field',
      continue: 'Call with action: "continue" for next suggestion',
      confirm: 'Call with action: "confirm" when done',
    },
  };
}

/**
 * Handle remove_field action
 */
async function handleRemoveField(session, sessionManager, input) {
  if (!input.fieldName) {
    return {
      success: false,
      message: 'Field name required',
      hint: 'Provide input: { fieldName: "..." }',
      currentSchema: session.schema.fields.map(f => f.name),
    };
  }

  const index = session.schema.fields.findIndex(f => f.name === input.fieldName);
  if (index === -1) {
    return {
      success: false,
      error: `Field "${input.fieldName}" not found`,
      currentSchema: session.schema.fields,
    };
  }

  session.schema.fields.splice(index, 1);
  sessionManager.updateSession({ schema: session.schema });

  return {
    success: true,
    message: `Field "${input.fieldName}" removed`,
    currentSchema: session.schema.fields,
  };
}

/**
 * Handle confirm action
 */
async function handleConfirm(session, sessionManager) {
  if (session.schema.fields.length === 0) {
    return {
      success: false,
      error: 'Cannot confirm empty schema',
      hint: 'Add at least one field before confirming',
    };
  }

  const hasPrimaryKey = session.schema.fields.some(f => f.isPrimaryKey);
  if (!hasPrimaryKey) {
    return {
      success: false,
      error: 'Schema must have a primary key (ID field)',
      hint: 'Add an ID field with type "ID (UUID)" or "ID (Int Auto)"',
    };
  }

  sessionManager.updateSession({
    schema: {
      ...session.schema,
      confirmed: true,
    },
    currentStep: 'generate',
  });

  return {
    success: true,
    step: 4,
    stepName: 'generate',
    progress: '4/6',
    message: 'Schema confirmed!',
    finalSchema: session.schema.fields,
    actions: {
      generate: 'Call with action: "generate" to create all files',
    },
  };
}

/**
 * Handle generate action
 */
async function handleGenerate(session, context) {
  const generationResult = await handleGenerationTool('gql_generate_all', {}, context);

  if (!generationResult.success) {
    return generationResult;
  }

  return {
    success: true,
    step: 5,
    stepName: 'codegen',
    progress: '5/6',
    message: 'Files generated successfully!',
    generatedFiles: generationResult.generatedFiles,
    summary: generationResult.summary,
    actions: {
      codegen: 'Run gql_run_codegen to generate TypeScript types',
      done: 'Feature building complete!',
    },
  };
}

/**
 * Analyze description helper
 */
function analyzeDescription(description) {
  const result = {
    entityName: null,
    operations: [],
  };

  const operationKeywords = {
    create: ['create', 'add', 'new', 'insert'],
    read: ['read', 'get', 'fetch', 'list', 'view', 'show'],
    update: ['update', 'edit', 'modify', 'change'],
    delete: ['delete', 'remove', 'destroy'],
  };

  const lower = description.toLowerCase();

  for (const [op, keywords] of Object.entries(operationKeywords)) {
    if (keywords.some(kw => lower.includes(kw))) {
      result.operations.push(op);
    }
  }

  // Extract entity name
  const quoted = description.match(/"([^"]+)"|'([^']+)'/);
  if (quoted) {
    result.entityName = quoted[1] || quoted[2];
  } else {
    const words = description.split(' ');
    const capitalized = words.filter((w, i) =>
      w && w.length > 2 && w[0] && i > 0 && w[0] === w[0].toUpperCase()
    );
    if (capitalized.length > 0) {
      result.entityName = capitalized[0];
    }
  }

  return result;
}






