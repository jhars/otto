# Claude Model Selection Decision Criteria

## Design Principle

**The selector itself runs on Sonnet.** This means the decision logic must be:
- Pattern-based and deterministic
- Fast to evaluate
- Not requiring deep reasoning to make the routing decision

## Selection Flow

```
┌─────────────────────────────────────────────────────────────┐
│                    Incoming GMF Prompt                       │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│              Sonnet: Model Selector                          │
│  • Extract task signals (keywords, patterns, scope)          │
│  • Match against learned categories                          │
│  • Apply decision rules                                      │
└───────────────────────────┬─────────────────────────────────┘
                            │
              ┌─────────────┴─────────────┐
              │                           │
              ▼                           ▼
┌─────────────────────┐     ┌─────────────────────┐
│   Route to Sonnet   │     │   Route to Opus     │
│   (Default path)    │     │   (Complex tasks)   │
└─────────────────────┘     └─────────────────────┘
```

## Complexity Indicators

These signals help determine if a task needs Opus:

### High Complexity (→ Opus)

| Indicator | Weight | Description |
|-----------|--------|-------------|
| Multi-file scope | High | Task mentions or requires changes across 4+ files |
| Architectural keyword | High | "design", "architecture", "restructure", "refactor entire" |
| Ambiguous requirements | High | Vague prompts requiring interpretation |
| Cross-module impact | High | Changes affect multiple GMF modules |
| Novel problem | Medium | No similar examples in training data |
| Performance/optimization | Medium | Requires analysis and decision-making |
| Bug with unclear cause | Medium | Debugging without obvious root cause |

### Low Complexity (→ Sonnet)

| Indicator | Weight | Description |
|-----------|--------|-------------|
| Single file edit | High | Clear single-file modification |
| Pattern following | High | "Add X like Y", "Same as Z" |
| Boilerplate request | High | Standard code generation |
| Field addition | Medium | Adding fields to existing structures |
| Clear specification | Medium | Detailed, unambiguous requirements |
| Documentation | Low | README, comments, JSDoc |

## GMF-Specific Heuristics

### Sonnet-Appropriate GMF Tasks

1. **Single resolver implementation** - Adding one resolver with clear schema
2. **Model field addition** - Adding columns to existing Sequelize model
3. **Component styling** - Modifying styles in existing components
4. **Query/mutation addition** - Adding to existing GraphQL operations
5. **Running codegen** - Executing GMF commands
6. **Test additions** - Following existing test patterns

### Opus-Appropriate GMF Tasks

1. **New module creation** - Full GMF module with schema, resolvers, models
2. **Schema design decisions** - Deciding relationships, types, structure
3. **Cross-module refactoring** - Changes affecting multiple domains
4. **Performance investigation** - Analyzing and optimizing queries
5. **Authentication/authorization** - Security-related implementations
6. **Complex bug investigation** - Debugging across stack layers

## Example Classification

### Example 1: Sonnet
**Prompt**: "Add a `nickname` field to the User model"
- Single file scope ✓
- Clear specification ✓
- Pattern following ✓
- **Decision**: Sonnet

### Example 2: Opus
**Prompt**: "Help me figure out why the draft picks are appearing in the wrong order"
- Debugging task
- Unclear root cause
- May span multiple files
- **Decision**: Opus

### Example 3: Sonnet
**Prompt**: "Create the resolver for the `getTeamsByLeague` query following the existing pattern"
- Pattern following ✓
- Single resolver ✓
- Clear reference pattern ✓
- **Decision**: Sonnet

### Example 4: Opus
**Prompt**: "Design the notification system architecture for real-time draft updates"
- Architecture keyword ✓
- Novel problem ✓
- Cross-module impact ✓
- **Decision**: Opus

## Data-Driven Refinement

As examples are collected in `/data/opus-examples/` and `/data/sonnet-examples/`, the decision criteria will be refined based on:

1. **Actual outcomes** - Did the chosen model succeed?
2. **Pattern discovery** - New signals that predict model suitability
3. **Category correlation** - Which GMF task types map to which models
4. **Edge cases** - Tasks that were misclassified

## Fallback Behavior

When the selector cannot confidently classify a task:
1. Default to Sonnet for cost efficiency
2. Include metadata flag: `"confidence": "low"`
3. Allow Sonnet to escalate if it recognizes complexity mid-task
