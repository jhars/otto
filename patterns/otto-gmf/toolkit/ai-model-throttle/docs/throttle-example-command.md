# /throttle-example Command

## Purpose

The `/throttle-example` command captures training data for the model throttle system. When you include this command in a prompt, you're indicating that the current task (or recently completed task) should be recorded as an example for model selection learning.

## Usage

Add `/throttle-example` anywhere in your prompt along with the model and outcome:

```
/throttle-example [model] [outcome]
[Optional: Additional context about why this model was appropriate]
```

### Parameters

| Parameter | Required | Values | Description |
|-----------|----------|--------|-------------|
| `model` | Yes | `opus`, `sonnet`, or model-agnostic tier like `capable`, `simple` | Which model handled/should handle this task |
| `outcome` | Yes | `success`, `partial`, `failed` | How well the model performed |

### Examples

**After a successful simple task:**
```
/throttle-example sonnet success
Adding a nickname field to the User model - straightforward field addition following existing patterns
```

**After a complex task requiring reasoning:**
```
/throttle-example opus success
Debugging the draft pick ordering issue - required understanding the full data flow across multiple files
```

**When a simpler model struggled:**
```
/throttle-example sonnet partial
Tried to refactor the authentication module but needed escalation to opus for the architectural decisions
```

## What Gets Captured

When you use `/throttle-example`, the system records:

1. **Task metadata**: Timestamp, task type, description
2. **Complexity indicators**: Files involved, architectural scope, ambiguity level
3. **Model used**: Which tier handled the task
4. **Outcome**: Success, partial, or failed
5. **Reasoning**: Why this model was or wasn't appropriate

## Data Storage

Examples are stored in:
- `ai-model-throttle/data/opus-examples/` - Tasks that needed capable models
- `ai-model-throttle/data/sonnet-examples/` - Tasks handled well by simpler models

## When to Use

Use `/throttle-example` when:
- You've just completed a task and want to record the model choice
- You notice a task would have been better handled by a different model
- You want to provide feedback on model selection decisions
- You're building up training data for the throttle system

## Processing

When the command is detected, the agent should:

1. Parse the model and outcome from the command
2. Analyze the current/recent task context
3. Extract complexity indicators
4. Create a JSON record following the template
5. Save to the appropriate examples directory
6. Confirm the example was recorded
