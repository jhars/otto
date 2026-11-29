# GMF Coding Vocabulary

This document defines key coding terminology used in GMF workflows. These terms help communicate code quality expectations and guide implementation decisions.

**Core Principle**: Code must be **understood**, **operational**, **functional**, **maintainable**, and **updatable** by humans. Human interactability is a highly valued attribute when evaluating code quality.

---

## Code Smell

**Origin**: The term "code smell" was popularized by Martin Fowler in "Refactoring: Improving the Design of Existing Code" (1999).

**Definition**: "A code smell is a surface indication that usually corresponds to a deeper problem in the system." Code smells are heuristics, not hard rules—they signal that code *may* need attention.

**Key Insight**: Smells are warning signs that suggest the code may need refactoring, even if it currently works. They represent patterns that make a developer pause and think "this feels wrong."

### Classic Code Smells (with JavaScript/React/GraphQL Examples)

| Smell | Description | Example |
|-------|-------------|---------|
| **Long Method** | Functions doing too much | React components with 200+ lines, `useEffect` with 50+ lines |
| **Duplicated Code** | Same logic scattered across files | Copy-pasted fetch logic in multiple components |
| **Feature Envy** | Code reaching too deeply into another module's data | Component directly accessing nested context internals |
| **Shotgun Surgery** | One change requires edits across many files | Renaming a field requires updates in 15 files |
| **Type Assertion Chains** | Bypassing type safety with `as unknown as Type` | `data.record as unknown as PremiumRecord` |
| **Magic Strings** | Hardcoded strings instead of constants/enums | `if (status === 'ACTIVE')` instead of using an enum |
| **Primitive Obsession** | Using primitives instead of small objects | Passing `userId: string` everywhere instead of `User` type |
| **Large Class/Component** | Component with too many responsibilities | A screen component that handles fetching, state, rendering, and navigation |
| **Dead Code** | Unused imports, functions, or variables | `import { unusedFunction } from './utils'` |
| **Deeply Nested Conditionals** | Hard-to-follow control flow | `if (a) { if (b) { if (c) { ... } } }` |

### TypeScript-Specific Code Smells

- **`as unknown as Type`**: Double assertion that completely bypasses type checking
- **`any` usage**: Disables all type checking for that value
- **`@ts-ignore` / `@ts-expect-error`**: Suppressing errors instead of fixing them
- **Non-null assertions (`!`)**: Asserting something exists without verification
- **Type widening when narrowing is possible**: Using `string` when a union of literals would work

### GraphQL-Specific Code Smells

- **Manual type definitions**: Creating interfaces that duplicate generated types
- **Type drift**: Custom types that don't match the GraphQL schema
- **Not using generated query types**: `useQuery<CustomType>` instead of `useQuery<GeneratedQuery>`
- **Ignoring `__typename`**: Not leveraging discriminated unions for type narrowing

### ORM/Database Code Smells (Sequelize)

| Smell | Severity | Description |
|-------|----------|-------------|
| **Explicit SQL JOINs** | Moderate | Writing raw SQL JOINs when ORM `include` + `order` can handle it. Prefer association traversal. |
| **2 nested includes** | Moderate | `include: [{ model: A, include: [{ model: B }] }]` - Acceptable but warrants review. Each nesting level adds JOIN complexity. |
| **3 nested includes** | High | Triple-nested includes significantly impact query performance and readability. Consider restructuring or separate queries. |
| **4+ nested includes** | Critical | Almost certainly a design problem. Database will struggle. Refactor into separate queries or rethink data model. |

**Why Nested Includes Are Problematic**:
- Each nesting level adds a SQL JOIN to the generated query
- JOINs multiply row counts exponentially (Cartesian product risk)
- Query execution time grows non-linearly with depth
- Difficult to debug the actual SQL being generated
- Often indicates the resolver is doing too much

**Preferred Patterns**:
```typescript
// ✅ Elegant: Use existing include structure for sorting
const sortCriteria = [
  [{ model: db.Metrics, as: 'metrics' },
   { model: db.Snapshot, as: 'snapshotLastPeriod' },
   'score', 'DESC']
];
// This leverages the include that's already there - no extra JOIN

// ❌ Code smell: Adding includes just for sorting/filtering
const result = await db.Record.findAll({
  include: [{
    model: db.Metrics,
    include: [{
      model: db.Snapshot,
      include: [{
        model: db.SomeOtherTable,  // 3 levels deep - red flag
        include: [{ model: db.AndAnother }]  // 4 levels - critical smell
      }]
    }]
  }]
});
```

**When to Address**: Code smells should be refactored when they:
- Make code harder for humans to understand
- Increase maintenance burden
- Create potential for bugs
- Violate type safety principles

---

## Code Design Pattern

**Origin**: The concept of "design patterns" in software was popularized by the "Gang of Four" (Gamma, Helm, Johnson, Vlissides) in "Design Patterns: Elements of Reusable Object-Oriented Software" (1994). The term draws from architect Christopher Alexander's work on patterns in building architecture.

**Definition**: A code design pattern is a reusable solution to a commonly occurring problem within a given context. Patterns are not finished designs that can be copy-pasted—they are templates or blueprints that describe how to solve a problem in a way that has proven reliable across many implementations.

> "Each pattern describes a problem which occurs over and over again in our environment, and then describes the core of the solution to that problem, in such a way that you can use this solution a million times over, without ever doing it the same way twice." — Christopher Alexander

### Why Patterns Matter for GMF

The GMF tool operates with a **passive pattern recognition capability**. This means:

1. **Recognizing Pre-existing Patterns**: When GMF enters a codebase, it should identify the patterns already in use—how hooks are structured, how resolvers are organized, how components handle data.

2. **Identifying Emergent Patterns**: As a codebase grows, patterns emerge organically. GMF should recognize these and help reinforce consistent usage.

3. **Pattern Consistency**: When implementing new logic, GMF should follow the patterns apparent in the codebase, not introduce foreign patterns that clash with established conventions.

4. **Pattern Quality Assessment**: Not all patterns are equal. GMF should recognize which patterns are scalable and which might become problematic as the codebase grows.

### Pattern Categories

| Category | Description | GMF Relevance |
|----------|-------------|---------------|
| **Creational** | Object creation mechanisms | Factory patterns for model instantiation |
| **Structural** | Composition of classes/objects | Component composition, hook composition |
| **Behavioral** | Communication between objects | Observer pattern (subscriptions), Strategy pattern |
| **Architectural** | System-level organization | Data-pipeline pattern, layer separation |
| **Framework-Specific** | Patterns idiomatic to a framework | React hooks pattern, Apollo cache patterns |

### GMF's Emergent Patterns

These patterns have emerged in the GMF architecture and should be followed:

#### The Hook Pattern
```typescript
// Pattern: Nullable input with auto-skip
function useFeatureName(id: string | null | undefined, options?) {
  const { data, loading, error } = useQuery(QUERY, {
    variables: { id: id! },
    skip: !id || options?.skip,  // Auto-skip when id is null/undefined
  });
  return { data, loading, error, result: data?.fieldName ?? [] };
}
```
**Why it's good**: Components can call hooks unconditionally; the hook handles missing data gracefully.

#### The Resolver Include Pattern
```typescript
// Pattern: Structured includes with helper reuse
const players = await db.Player.findAll({
  where: { ... },
  include: [
    { model: db.Team, as: 'team' },
    {
      model: db.Statistics,
      as: 'statistics',
      include: statLineData(db, targetLeague), // Reuse helpers!
    },
  ],
});
```
**Why it's good**: Consistent structure, reusable helpers, predictable data shape.

#### The Type Hub Pattern
```typescript
// Pattern: Centralized type re-exports with client extensions
// src/API/types.ts
export { Player, Team, TargetLeague } from '../generated/graphql';
export const TargetLeague = {
  ...GeneratedTargetLeague,
  NOLEAGUE: 'NOLEAGUE' as const,  // Client-only extension
};
```
**Why it's good**: Single import location, clean extension mechanism, backwards compatible.

#### The Query-Derived Type Pattern
```typescript
// Pattern: Extract element types from query results
type AvailablePlayer = NonNullable<
  NonNullable<AvailableDraftPlayerPoolQuery['availableDraftPlayerPool']>[number]
>;
```
**Why it's good**: Types match exactly what the query returns, not the full schema type.

### Pattern Scalability Assessment

When evaluating patterns, GMF should consider scalability across multiple dimensions:

| Dimension | Good Pattern Traits | Warning Signs |
|-----------|---------------------|---------------|
| **Horizontal (more features)** | Self-contained, doesn't require changes elsewhere | Adding a feature requires touching many unrelated files |
| **Vertical (deeper nesting)** | Flat or controlled depth | 4+ levels of nesting (includes, components, callbacks) |
| **Team (more developers)** | Consistent, easy to learn | "Only Alice knows how this works" |
| **Data (larger datasets)** | Pagination-ready, lazy-loadable | Fetches everything up front |
| **Client/Server** | Clear boundary, type-safe contract | Tight coupling, duplicated logic |

### Problematic Patterns to Flag

GMF should recognize and flag these patterns as potentially problematic:

| Pattern | Problem | Better Alternative |
|---------|---------|-------------------|
| **God Component** | One component doing everything | Split into focused components |
| **Prop Drilling (5+ levels)** | Props passed through many intermediaries | Context or composition |
| **Copy-Paste Resolver Logic** | Same include structure duplicated | Extract to helper functions |
| **Type Casting Chains** | `as unknown as Type` | Proper type guards |
| **Callback Hell** | Deeply nested callbacks | async/await, promise chains |
| **Mega-Query** | One query fetching everything | Focused queries, fragments |
| **String-Typed Enums** | `status === 'active'` | TypeScript enums |

### GMF Pattern Recognition Workflow

When implementing new logic, GMF should:

1. **Scan for existing patterns**: Look at how similar problems are already solved
2. **Identify the dominant pattern**: What approach is used most consistently?
3. **Assess pattern quality**: Is this pattern scalable? Any warning signs?
4. **Follow or improve**: Either follow the existing pattern or propose a better one with justification
5. **Flag inconsistencies**: If the codebase has conflicting patterns, note this

### Pattern vs Anti-Pattern

| Aspect | Pattern (Good) | Anti-Pattern (Bad) |
|--------|----------------|-------------------|
| **Intent** | Solves a recurring problem well | Solves a problem but creates others |
| **Scalability** | Works at small and large scale | Works initially, fails at scale |
| **Learnability** | Easy to understand and replicate | Requires special knowledge |
| **Maintenance** | Easy to modify and extend | Fragile, hard to change |

### The Pattern Consistency Principle

> "The best code is code that looks like it was written by one person."

When GMF implements new features, the code should blend seamlessly with existing code. A developer reviewing the PR should not be able to tell which parts were AI-generated based on stylistic differences.

**Practical implication**: Before writing new code, GMF should read existing code in the same domain to understand the local patterns, then match them.

---

## Elegant Solution

**Definition**: An elegant solution is code that solves a problem in a clear, simple, and maintainable way that humans can easily understand, debug, and modify.

### The Human Readability Principle

> "Code is read far more often than it is written." — Guido van Rossum

> "Debugging is twice as hard as writing the code in the first place. Therefore, if you write the code as cleverly as possible, you are, by definition, not smart enough to debug it." — Brian Kernighan

**Clarity Over Cleverness**: One-liners that obscure intent are NOT elegant, even if they're technically impressive. If a developer cannot quickly understand what code does, it's not elegant.

### Characteristics of Elegant Code

- **Clear Intent**: The code's purpose is immediately obvious to a human reader
- **Simple**: Uses the simplest approach that solves the problem
- **Human-Readable**: Can be understood without extensive mental parsing
- **Type-Safe**: Leverages TypeScript's type system rather than bypassing it
- **Maintainable**: Easy to modify and extend without breaking other parts
- **Debuggable**: Easy to set breakpoints and trace execution flow
- **Idiomatic**: Follows language/framework conventions and patterns
- **DRY**: Doesn't repeat code unnecessarily
- **Uses Generated Types**: Prefers generated types over manual type definitions

### Elegant Patterns (JavaScript/React/GraphQL)

**Type Guards that TypeScript Understands**:
```typescript
// Elegant: TypeScript properly narrows the type
function isPremiumRecord(record: RecordFromQuery): record is PremiumRecord {
  return record.__typename === 'PremiumRecord';
}

if (isPremiumRecord(data.record)) {
  // TypeScript knows this is PremiumRecord
  setRecord(data.record);
}
```

**Explicit Property Access**:
```typescript
// Elegant: Clear, debuggable, TypeScript-verified
switch (key) {
  case 'owner':
    return record.owner;
  case 'assignee':
    return record.assignee;
  // ...
}

// Less elegant: Dynamic access requires type assertions
return (record as any)[key];
```

**Descriptive Function Names**:
```typescript
// Elegant: Name explains intent
function getRosterPlayerByPosition(roster, position) { ... }

// Less elegant: Vague name
function getPlayer(r, p) { ... }
```

**Small, Focused Components**:
```typescript
// Elegant: Single responsibility
<RosterSpotRow spotLabel="G" player={roster.goalie} />

// Less elegant: Component doing too much
<RosterSection 
  handleFetching 
  handleValidation 
  handleRendering 
  handleNavigation 
/>
```

### Principles

- Prefer compiler-verified type safety over runtime checks
- Use the type system to express constraints, not work around them
- Choose solutions that scale and remain maintainable
- **When multiple solutions exist, choose the one that's easiest for humans to understand**
- Prioritize debuggability over brevity

---

## Unelegant Suggestion

**Definition**: An unelegant suggestion is a proposed solution that, while it may work, exhibits code smell characteristics. It solves the immediate problem but introduces complexity, type safety issues, or maintenance burden that hinders human interactability.

### Warning Signs

Code is likely unelegant when:
- It makes a developer pause and think "this feels wrong"
- It requires mental gymnastics to understand
- It bypasses the type system with assertions
- It creates workarounds instead of fixing root causes
- It's hard to debug or set breakpoints in
- It would confuse a new team member

### The Cleverness Trap

Solutions that seem elegant to the writer but confuse the reader are NOT elegant. AI agents and experienced developers can sometimes produce "clever" code that:
- Uses advanced language features unnecessarily
- Chains multiple operations in ways that are hard to trace
- Optimizes for brevity over clarity
- Works correctly but is difficult to modify

### Anti-Patterns by Technology

**React**:
- Prop drilling through many levels
- Inline anonymous functions in render (creates new function each render)
- `useEffect` doing too many things
- Massive components with mixed concerns

**TypeScript**:
- `as unknown as Type` double assertions
- Liberal use of `any`
- Ignoring type errors with `@ts-ignore`
- Complex conditional types when simpler solutions exist

**GraphQL**:
- Not using generated types from codegen
- Manual type definitions that drift from schema
- Ignoring `__typename` for union type handling
- Custom interfaces instead of query-generated types

### Examples of Unelegant vs Elegant

| Unelegant | Elegant |
|-----------|---------|
| `data.record as unknown as PremiumRecord` | Type guard: `if (isPremiumRecord(data.record))` |
| Custom `RosterData` interface | Generated `RosterQuery` type |
| `(roster as any)[key]` | Explicit switch/case with property access |
| 200-line component | Multiple small, focused components |
| `useEffect` with 10 dependencies | Custom hooks with single responsibilities |
| `kind: "import"` for a metric file | `kind: "metric"` (E-001) |
| Log secret names, bucket, and region at startup | `Configuration loaded`, with none of those (E-002) |

### Recorded examples

The canonical log is `root/knowledge/elegant-code.md`, written by `/otto-elegant`. `/otto` records an example the same way after it finishes the prompt. When a new example is a short unelegant-versus-elegant pair, add a row to the table above. When it is one side only, add a bullet here: verdict, one-line lesson, and the record id (`E-###`). Do not paste a second full copy of a long sample.

Short pairs are rows in the table above. E-001 is the first: a stored kind should name the thing (`metric`), not the action (`import`). E-002: a startup confirmation must not log secret names, bucket, or region. One-sided examples are bullets below.

### When Identified

When a user calls a suggestion "unelegant", "non-elegant", or identifies a "code smell", the agent should:
1. Recognize this as feedback that the solution lacks human interactability
2. Re-evaluate the approach to find a more human-readable solution
3. Look for ways to leverage TypeScript's type system properly
4. Consider using generated types, type guards, or framework features
5. **Simplify the solution while maintaining correctness and human readability**
6. Record the example with `/otto-elegant` into `root/knowledge/elegant-code.md` and into this section

---

## Human Interactability Principle

**Core Belief**: Code exists to be **maintained by humans** over time. The most efficient or compact code is not the best code if humans cannot work with it effectively.

### Attributes of Human-Interactable Code

| Attribute | Description |
|-----------|-------------|
| **Understandable** | A new team member can grasp it within reasonable time |
| **Debuggable** | Easy to set breakpoints and trace execution |
| **Modifiable** | Can be changed without fear of breaking unrelated functionality |
| **Familiar** | Uses patterns and idioms the team knows |
| **Traceable** | Clear control flow without goto-like jumps |
| **Self-Documenting** | Good naming reduces need for comments |

### The Readability Test

Ask yourself:
1. Can a developer unfamiliar with this code understand it in under 5 minutes?
2. Can they confidently make a small change without extensive study?
3. Can they debug it by reading the code and setting breakpoints?
4. Does the code use patterns they've seen before?

If any answer is "no," the code may lack human interactability.

### Human vs Machine Optimization

| Machines Optimize For | Humans Need |
|-----------------------|-------------|
| Execution speed | Reading speed |
| Memory efficiency | Cognitive efficiency |
| Fewer operations | Fewer surprises |
| Compact representation | Clear representation |

**Code that is optimal for machines is often suboptimal for humans, and vice versa.**

---

## The AI-Elegance Distinction

AI agents (including this one) may naturally optimize for:
- **Brevity**: Fewer lines of code
- **Efficiency**: Fewer operations or function calls
- **Correctness**: Solving the stated problem
- **Pattern Matching**: Using solutions from training data

However, humans additionally need:
- **Readability**: Can understand at a glance what code does
- **Debuggability**: Can set breakpoints and trace execution flow
- **Modifiability**: Can change code without rewriting it entirely
- **Familiarity**: Uses patterns the team already knows
- **Context Clarity**: Makes sense within the broader codebase

### When AI Suggestions Feel "Off"

Trust that intuition. When code from an AI (or any source) feels wrong, it often indicates:
- The solution lacks human interactability
- It's optimized for the wrong goals (brevity over clarity)
- It uses patterns unfamiliar to the codebase
- It bypasses type safety or framework conventions
- It would be difficult to debug or modify later

**The user's discomfort is valid feedback.** An elegant solution should feel right to the human who will maintain it.

### The GMF Standard

When the GMF tool suggests code, it should prioritize:
1. **Human readability** over machine efficiency
2. **Type safety** over type workarounds
3. **Familiar patterns** over clever solutions
4. **Explicit code** over implicit magic
5. **Debuggability** over brevity

---

## Usage in GMF Workflows

When these terms are used:

- **"This is a code smell"** → Refactor to remove the problematic pattern with human readability in mind
- **"I want an elegant solution"** → Find a simpler, type-safe, human-readable, maintainable approach
- **"That's unelegant"** → Re-evaluate and propose a better solution that prioritizes human interactability
- **"Follow the existing pattern"** → Scan codebase for how similar problems are solved, match that approach
- **"This doesn't match our patterns"** → Review existing code, identify the dominant pattern, refactor to match

**Key Principle**: Elegant solutions are ones that humans can understand, debug, and maintain. They leverage the type system and framework features rather than working around them.

**Pattern Consistency Principle**: New code should blend seamlessly with existing code. Before implementing, GMF should read existing code in the same domain to understand local patterns.

---

## Data-Pipeline

**Definition**: In the GMF architecture, a **data-pipeline** is the complete path data travels from its source (database) through all transformation layers to its destination (UI component).

### The Full Data-Pipeline Path

```
Database Table
     │
     ▼
Sequelize Model (ORM)
     │
     ▼
GraphQL Resolver (business logic)
     │
     ▼
GraphQL Schema (types.mts, queries.mts)
     │
     ▼
Server Codegen (generates server types)
     │
     ▼
Client Query (queries.ts)
     │
     ▼
Client Codegen (generates client types + hooks)
     │
     ▼
Client Hook (useFeatureName.ts)
     │
     ▼
React Component (consumes data)
```

### Data-Pipeline vs Fullstack Chore

| Scenario | Classification |
|----------|----------------|
| Creating a new query with resolver logic | **Building a data-pipeline** |
| Adding a new relationship/include to a resolver | **Modifying a data-pipeline** |
| Adding a field that already exists in the resolver | Fullstack chore (pipeline exists, just extending) |
| Renaming a field across layers | Fullstack chore (pipeline exists, just renaming) |
| Wiring existing data to a new component | Fullstack chore (pipeline exists, just connecting) |

### Why This Term Matters

The data-pipeline concept helps classify the complexity of fullstack work:

- **Building new pipelines** (`/gmf-fullstack`): Requires careful planning, understanding of relationships, resolver logic, type generation, and hook design.

- **Adjusting existing pipelines** (`/gmf-fullstack-chore`): The infrastructure exists; you're just making minor adjustments across the layers.

Thinking in terms of data-pipelines helps answer: "Am I laying new pipes or just adjusting existing plumbing?"

---

## Architectural Elegance

**Definition**: Architectural elegance is the quality of a software system's structure that makes it naturally understandable, evolvable, and maintainable at the system level — beyond just the code level.

### Characteristics of Architecturally Elegant Systems

| Characteristic | Description |
|----------------|-------------|
| **Clear Boundaries** | Each layer has a well-defined responsibility |
| **Unidirectional Data Flow** | Data flows predictably through the system |
| **Single Source of Truth** | One authoritative source for each piece of information |
| **Minimal Coupling** | Changes in one layer don't cascade unnecessarily |
| **Discoverable** | A new developer can navigate and understand the system structure |
| **Consistent Patterns** | Similar problems are solved similarly throughout |

### GMF's Architectural Elegance

The GMF architecture achieves elegance through:

1. **GraphQL as the Contract**: Schema defines what's possible; codegen enforces it
2. **Type Flow**: Types are generated, not manually maintained — preventing drift
3. **Layer Separation**: Database, API, and Client are cleanly separated
4. **Convention Over Configuration**: Predictable file locations, naming patterns
5. **Data-Pipeline Model**: Clear path from database to UI

### Code Elegance vs Architectural Elegance

| Scope | Focus | Example |
|-------|-------|---------|
| **Code Elegance** | Individual functions, components | A well-written type guard |
| **Architectural Elegance** | System structure, layer interactions | The type generation pipeline |

Both matter. Architecturally elegant systems make it easier to write elegant code, and elegant code reinforces good architecture.

### When to Consider Architectural Elegance

- When adding new features (does this fit the existing patterns?)
- When debugging (is the data-pipeline clear?)
- When refactoring (does this improve system-level clarity?)
- When onboarding (can a new developer understand the structure?)

---

## Ceremony

**Definition**: Ceremony is the boilerplate, wrapper code, abstractions, or procedural overhead required to accomplish something. It's the distance between "what you want to do" and "what you have to write to do it."

**Key Insight**: Ceremony is not inherently bad. Sometimes ceremony is exactly what's needed — proper error handling, type definitions, abstraction layers, and configuration all serve real purposes. The issue is **unnecessary ceremony**: adding overhead when a more elegant solution exists.

### Origin

The term is commonly used in programming language discussions to contrast languages with high vs low ceremony. Java is often cited as "high ceremony" (verbose boilerplate), while Python is "low ceremony" (concise, direct).

### Examples of Ceremony

| Ceremony | What It Looks Like |
|----------|-------------------|
| **Wrapper functions** | Creating a function just to call another function with slightly different parameters |
| **Single-use abstractions** | Creating an interface/type for an object used exactly once |
| **Over-engineering** | Adding abstraction layers "in case we need them later" |
| **Defensive over-checking** | Extensive null checks when the data is guaranteed by the system to exist |
| **File proliferation** | Creating a new file/module for 5 lines of code |
| **Intermediate variables** | Breaking a simple expression into multiple named steps when it doesn't aid clarity |

### Ceremony-Free (Elegant) Example

```typescript
// The draft queue fix: one character change
const isUpcomingPick = mappedPickNumber >= draft.currentPickNumber;
```

No new functions. No new variables. No comments explaining the obvious. Just the fix.

### Ceremonial (Unelegant) Alternative

```typescript
// Same fix with unnecessary ceremony
const currentPickNumber = draft.currentPickNumber;
const isCurrentPick = mappedPickNumber === currentPickNumber;
const isFuturePick = mappedPickNumber > currentPickNumber;
const isUpcomingOrCurrentPick = isCurrentPick || isFuturePick;
const isUpcomingPick = isUpcomingOrCurrentPick;
```

Both work, but the second adds:
- Extra variables that don't aid understanding
- Extra cognitive load to trace through
- More code to maintain and potentially break

### The Ceremony Test

Before adding code, ask:
1. **Does this directly solve the problem?** If not, it might be ceremony.
2. **Would removing this break the solution?** If not, it's ceremony.
3. **Does this add clarity or just add lines?** If just lines, it's ceremony.
4. **Am I adding this "just in case"?** That's preemptive ceremony.

### Ceremony vs Necessary Structure

Not all structure is ceremony. Some things that look like overhead are actually valuable:

| Valuable Structure | Why It's Not Ceremony |
|-------------------|----------------------|
| Type definitions used in multiple places | Enables type safety and reuse |
| Error handling for external inputs | System boundary protection |
| Well-named helper functions | Genuine abstraction, improves readability |
| Configuration for different environments | Required for deployment |

**The distinction**: Ceremony adds code without adding value. Structure adds code that pays for itself in clarity, safety, or reuse.

### GMF Principle

> "Use ceremony when it provides value; avoid it when a simpler solution exists."

Ceremony is appropriate when:
- It enables type safety, reuse, or testability
- It protects system boundaries (user input, external APIs)
- It genuinely improves readability or maintainability
- The overhead pays for itself

Ceremony is unnecessary when:
- A simpler solution solves the same problem
- It's added "just in case" for hypothetical futures
- It adds lines without adding clarity or safety
- The overhead doesn't pay for itself

---

## GMFKB (GMF Knowledge Base)

**Definition**: The **GMFKB** (pronounced "gmf-kay-bee") is the collection of documented knowledge, constraints, patterns, and learnings that govern how the GMF tool operates. It includes:

- **GMF_CONTEXT_INDEX.md**: The master index mapping commands to relevant documentation
- **GMF_CODING_VOCABULARY.md**: This document, defining terminology and coding standards
- **docs/kb/**: Universal articles and toolkits (indexed in `docs/kb/README.md`)
- **Agent Memories**: Persistent rules stored in the agent's memory system
- **Project Documentation**: All docs in `resources/docs/` that inform GMF behavior

### Purpose

The GMFKB serves as the "filter" through which all GMF operations pass. Before executing any `/gmf-*` command, the agent should consult the GMFKB to:

1. Understand constraints that always apply
2. Load relevant documentation for the specific command
3. Follow established patterns and conventions
4. Avoid repeating past mistakes (captured learnings)

### Updating the GMFKB

The GMFKB should be updated when:
- New constraints are established (like commit approval requirements)
- New terminology is introduced
- Learnings from past issues should be documented
- Patterns emerge that should be formalized

Updates to the GMFKB are made through the `/gmf-KB` command. Use `/gmf-tooling` when changing GMF commands, hooks, or registry — not for routine knowledge capture.

---

## Throttle

**Definition**: A **throttle** is a decision point where a system determines which AI model (or resource tier) should handle a given task. In GMF, throttling refers to routing prompts to the appropriate model based on task complexity — for example, routing simple tasks to a faster/cheaper model and complex tasks to a more capable model.

**Key Insight**: The throttle decision itself must be lightweight enough to run on the simpler model. If the decision requires deep reasoning, you've already lost the efficiency gains.

### Origin

The term borrows from mechanical throttles that control flow rate. In AI/ML contexts, "throttling" often refers to rate limiting, but in GMF we use it specifically for **model selection routing**.

### Why Throttling Matters

| Without Throttling | With Throttling |
|-------------------|-----------------|
| All tasks use the most capable (expensive) model | Tasks routed to appropriate model tier |
| High latency for simple tasks | Fast responses for simple tasks |
| Unnecessary cost | Cost-optimized by task complexity |
| One-size-fits-all approach | Right-sized model for each task |

### Throttle Decision Factors

When determining which model should handle a GMF task, consider:

| Factor | Simple Model | Capable Model |
|--------|--------------|---------------|
| **Scope** | Single file, clear location | Multi-file, architectural impact |
| **Ambiguity** | Clear requirements | Vague or open-ended |
| **Pattern** | Following existing patterns | Novel problem-solving |
| **Reasoning** | Straightforward execution | Nuanced decision-making |
| **Risk** | Low impact if wrong | High impact, needs careful thought |

### GMF Throttle Categories

| Task Type | Typical Routing | Reasoning |
|-----------|-----------------|-----------|
| Single resolver implementation | Simple | Pattern-following |
| Schema design decisions | Capable | Architectural impact |
| Field additions | Simple | Boilerplate |
| Cross-module refactoring | Capable | Requires understanding relationships |
| Running codegen | Simple | Command execution |
| Debugging unclear issues | Capable | Investigation and reasoning |

### The Throttle Command: `/throttle-example`

Use `/throttle-example` anywhere in a prompt to indicate you're providing training data for the model selector. This captures examples of tasks and their appropriate model routing for future pattern learning.

**Format**:
```
/throttle-example [model: opus|sonnet] [outcome: success|partial|failed]
[Description of the task and why this model was appropriate]
```

### Throttle vs Rate Limiting

| Throttle (GMF) | Rate Limiting (Traditional) |
|----------------|----------------------------|
| Selects WHICH model handles a task | Limits HOW MANY requests per time |
| Quality/capability routing | Volume control |
| Per-task decision | Per-user/per-time decision |
| Cost optimization | Abuse prevention |

### The Throttle Principle

> "Use the simplest model that can reliably complete the task."

This parallels the elegance principle: don't over-engineer. If a simpler model can handle a task well, using a more capable model adds unnecessary cost and latency without benefit.

### Model-Agnostic Design

While GMF currently considers Claude models (Opus, Sonnet), the throttle concept is **model-agnostic**. The same principles apply to:
- Different model families (Claude, GPT, Gemini, etc.)
- Different model sizes within a family
- Local vs cloud models
- Specialized vs general models

The throttle decision framework focuses on task characteristics, not specific model names.

---

## gmf-sql (gmfsql)

**Definition**: **gmf-sql** (also written as **gmfsql**) refers to the root GMF server database — the primary relational database that backs the GMF application's server layer. This is the Sequelize-managed database containing all core data models (the project's domain tables — e.g., Users, Accounts, Records) that the GraphQL resolvers query and mutate.

**Usage**: When referencing "the database" in GMF context, gmf-sql disambiguates from other data sources (scraped JSON files, external APIs, cached data). It specifically means the server's SQL database accessed through Sequelize ORM and exposed via GraphQL resolvers.

**Synonyms**: `gmf-sql`, `gmfsql`

---

## Related Concepts

- **Type Safety**: Elegant solutions maintain type safety; unelegant ones bypass it
- **Generated Types**: Prefer using generated GraphQL types over custom interfaces
- **Type Narrowing**: Use proper type guards that TypeScript understands, not type assertions
- **Simplicity**: The simplest solution that works correctly is usually the most elegant
- **Human Interactability**: Code must be understood and maintained by humans, not just executed by machines
- **Data-Pipeline**: The path data travels from database through all layers to the UI
- **Architectural Elegance**: System-level clarity, consistency, and maintainability
- **Code Design Pattern**: Reusable solutions to recurring problems; GMF should recognize and follow existing patterns
- **Ceremony**: Boilerplate and procedural overhead; use when it provides value, avoid when a simpler solution exists
- **Throttle**: Model selection routing; choosing the appropriate AI model tier based on task complexity

---

## References

- Gamma, Helm, Johnson, Vlissides, "Design Patterns: Elements of Reusable Object-Oriented Software" (1994)
- Martin Fowler, "Refactoring: Improving the Design of Existing Code" (1999)
- Robert C. Martin, "Clean Code: A Handbook of Agile Software Craftsmanship" (2008)
- Brian Kernighan and P.J. Plauger, "The Elements of Programming Style" (1978)
