---
description: Generate a git commit command with an AI-crafted commit message
---

Generate a ready-to-paste git commit command with a descriptive message summarizing all changes since the last commit.

## Workflow

### Step 1: Gather Change Context

Run these commands to understand the current changes:

```bash
git status
```

```bash
git diff --staged
```

```bash
git diff
```

```bash
git log --oneline -5
```

### Step 2: Analyze and Summarize

Based on the diff output, identify:
- **What changed**: Files modified, added, or deleted
- **Why it changed**: The purpose/intent behind the changes
- **Impact**: What functionality is affected

### Step 3: Generate Commit Message

Craft a commit message following these conventions:
- **First line**: Imperative mood, <72 chars (e.g., "Add user authentication flow")
- **Body** (if needed): Explain the "why" not the "what"
- Use conventional commit prefixes when appropriate:
  - `feat:` - New feature
  - `fix:` - Bug fix
  - `refactor:` - Code restructuring
  - `style:` - Formatting, no logic change
  - `docs:` - Documentation only
  - `test:` - Adding/updating tests
  - `chore:` - Maintenance tasks

### Step 4: Output Ready-to-Paste Command

Present the command in a code block that can be copied directly:

```bash
git add -A && git commit -m "your message here"
```

For multi-line messages, use this format:

```bash
git add -A && git commit -m "$(cat <<'EOF'
feat: Add draft clock race condition handling

- Implement mutex pattern for concurrent timer operations
- Add state validation before clock transitions
- Include rollback logic for failed operations
EOF
)"
```

### Step 5: Offer to Run Directly

After presenting the command, ask the user if they want you to run it directly:

> **Ready to commit?** Reply "yes" or "y" and I'll run the commit for you, or copy the command above to run it yourself.

If the user confirms, execute the git add and commit command using the Shell tool with `git_write` permissions.

## Output Format

Always output:
1. A brief summary of what changed (2-3 sentences max)
2. The ready-to-paste git command in a code block
3. Optional: Note if there are unstaged changes that won't be included
4. The offer to run the commit directly

## Notes

- If no changes are detected, inform the user
- If changes are only staged OR only unstaged, mention this
- For large changesets, focus on the high-level purpose rather than listing every file
- When running the commit directly, use `required_permissions: ["git_write"]` on the Shell tool
