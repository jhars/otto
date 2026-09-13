---
description: Inject new context into a current or recent process
---

This command provides **important information that should influence the current or recently completed work**.

## What This Command Is For

Use `/gmf-inprocess` when you need to:
- **Inject new requirements** mid-task that change how the work should be done
- **Correct assumptions** the agent made that need adjustment
- **Add constraints** you forgot to mention initially
- **Redirect the approach** based on new information
- **Provide clarifying context** that affects data processing or implementation

## How to Use

Simply invoke `/gmf-inprocess` followed by the new information:

```
/gmf-inprocess Actually, that field should be nullable — we have legacy records without it
```

```
/gmf-inprocess Stop — I realized we need to filter out soft-deleted records in that query
```

```
/gmf-inprocess The design changed: use the secondary color for that component instead
```

## Agent Behavior

When `/gmf-inprocess` is invoked:

1. **Pause current work** if actively in progress
2. **Acknowledge the new information** explicitly
3. **Assess impact** on the current/recent task:
   - What already-completed work is affected?
   - What planned work needs adjustment?
   - Are there cascading implications?
4. **Propose adjustments** or corrections
5. **Resume work** with the new context integrated

## Key Principle

The information provided with `/gmf-inprocess` takes **priority over prior assumptions**. The agent should:
- NOT continue blindly with the original plan
- NOT require the user to re-explain the entire task
- Integrate the new context seamlessly into the ongoing work

---

What new information do you need to inject into the current process?
