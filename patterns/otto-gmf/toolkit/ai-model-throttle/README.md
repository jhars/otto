# AI Model Throttle

A **throttle** system for GMF (GraphQL Mobile Framework) that routes tasks to the appropriate AI model tier based on complexity.

> **Throttle** (n.): A decision point where a system determines which AI model (or resource tier) should handle a given task. See [GMF_CODING_VOCABULARY.md](../docs/GMF_CODING_VOCABULARY.md#throttle) for the full definition.

## Purpose

This tool analyzes GMF task characteristics and routes prompts to the appropriate model tier:
- **Capable Tier** (e.g., Opus): Complex architectural decisions, multi-file refactoring, nuanced reasoning
- **Simple Tier** (e.g., Sonnet): Routine code generation, simple edits, well-defined tasks

### Design Constraint

**The throttle itself runs on the simple tier.** The decision logic must be pattern-based and lightweight — if the routing decision requires deep reasoning, you've already lost the efficiency gains.

## Model-Agnostic Design

While current examples use Claude models (Opus/Sonnet), the throttle concept applies to any model hierarchy:
- Different model families (Claude, GPT, Gemini, etc.)
- Different sizes within a family
- Local vs cloud models
- Specialized vs general models

The decision framework focuses on **task characteristics**, not specific model names.

## Directory Structure

```
ai-model-throttle/
├── README.md                           # This file
├── selector-config.json                # Configuration and decision rules
├── data/
│   ├── task-categories.json            # GMF task type classification
│   ├── opus-examples/                  # Tasks requiring capable models
│   │   └── _template.json              # Example template
│   └── sonnet-examples/                # Tasks for simple models
│       └── _template.json              # Example template
└── docs/
    ├── decision-criteria.md            # Selection logic documentation
    └── throttle-example-command.md     # /throttle-example usage guide
```

## The `/throttle-example` Command

Use `/throttle-example` anywhere in a prompt to capture training data:

```
/throttle-example [model] [outcome]
[Description of why this model was appropriate]
```

**Examples:**
```
/throttle-example sonnet success
Adding nickname field to User model - straightforward pattern-following

/throttle-example opus success
Debugging draft pick ordering - required multi-file investigation
```

See [docs/throttle-example-command.md](docs/throttle-example-command.md) for full documentation.

## Data Collection Format

Examples are stored as JSON with complexity indicators:

```json
{
  "id": "throttle-YYYYMMDD-NNN",
  "timestamp": "ISO-8601 date",
  "task_type": "category from task-categories.json",
  "description": "Brief task description",
  "prompt_summary": "Condensed prompt for pattern matching",
  "complexity_indicators": {
    "files_involved": 0,
    "architectural_decision": false,
    "cross_module_impact": false,
    "requires_context_understanding": false,
    "ambiguous_requirements": false
  },
  "model_tier": "capable|simple",
  "model_used": "opus|sonnet|etc",
  "outcome": "success|partial|failed",
  "reasoning": "Why this routing was appropriate"
}
```

## GMF Task Categories

| Category | Description | Typical Tier |
|----------|-------------|--------------|
| `schema-design` | GraphQL schema creation/modification | TBD |
| `resolver-implementation` | Writing GraphQL resolvers | TBD |
| `model-creation` | Sequelize model definitions | TBD |
| `migration-generation` | Database migrations | TBD |
| `client-query-hook` | Apollo client hooks | TBD |
| `component-creation` | React Native components | TBD |
| `style-system` | GMF style architecture | TBD |
| `debugging` | Bug investigation and fixes | TBD |
| `refactoring` | Code restructuring | TBD |
| `architecture` | System design decisions | TBD |
| `codegen-execution` | Running GMF codegen commands | TBD |
| `fullstack-feature` | End-to-end feature implementation | TBD |

## The Throttle Principle

> "Use the simplest model that can reliably complete the task."

This parallels the GMF elegance principle: don't over-engineer. If a simpler model can handle a task well, using a more capable model adds unnecessary cost and latency without benefit.

## Future Usage

Once sufficient data is collected, this throttle will:
1. Analyze incoming GMF prompts (on the simple tier)
2. Extract task characteristics via pattern matching
3. Match against learned category patterns
4. Route to appropriate model tier
5. Track outcomes for continuous learning
