---
description: {{DESCRIPTION}}
---

# otto-end-allow-commands

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

End the temporary command grant for **this** Otto project. After this command,
constraints #16, #17, and #18 are back in full: the agent does not push a
repository, update an AWS service, change cloud resources with the Amplify CLI,
or `terraform apply` / `terraform destroy`. It prints those commands for the
user to run.

The prompt after the command is ignored. This always clears the whole grant.
There is no per-class revoke. To narrow a grant, run `/otto-allow-commands`
again with the classes that should remain.

## How to run
1. Resolve the project root: the directory of `otto.config.json`. If there is
   no `otto.config.json`, stop.
2. Resolve the framework root: `otto.config.json` → `ottoHome`, else
   `OTTO_HOME`, else the directory that contains `tools/command-allow.js`.
3. Revoke:

```bash
node <ottoHome>/tools/command-allow.js revoke --repo <project-root>
```

4. Read the JSON. If `removed` is true, say the grant is gone and name the
   blocks that apply again (AWS CLI updates, Amplify cloud changes, CDK, SAM,
   Serverless, eksctl, Pulumi, Terraform apply/destroy, remote git publish).
   If `removed` is false, say there was no grant.
5. Do not run a command those blocks cover in this same turn. Do not recreate
   the file. Do not edit `.cursor/hooks.json` or the hook script.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. Never auto-commit. #19 ends here.
