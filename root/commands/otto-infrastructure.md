---
description: {{DESCRIPTION}}
---

# otto-infrastructure

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

The prompt after `/otto-infrastructure` is a request about **network and server
infrastructure**: hosting, VPC, subnets, compute, DNS, TLS, ingress, managed
data, and the IaC that defines them. This command owns that work.

`/otto-devOps` deploys a build of an app. This command defines and changes the
infrastructure those apps run on. AWS is the only devops target at root.

## Read the project first
1. Call `otto_describe_stack`.
2. Read `infrastructure` on `otto.config.json` (the `otto init` choice):
   - `existing` — integrate hosting that is already in place (`path` may be
     outside this project folder; `note` is the user's description)
   - `standard-aws` — Otto's Option B blueprint was copied into `infra/`
   - `later` — no choice yet
3. Read `devops` (and `detected.devops`). `otto detect` attempts to define
   hosting from `infra/` and from `infrastructure.path`. Use that definition
   as the current shape. If `defined` is false, say so before proposing a new one.

The blueprint and cost model live in `OTTO_HOSTING_INFRASTRUCTURE_GUIDE.md`.
Option B is the standardized AWS setup: one VPC, no load balancer, Caddy on
the instance, Graviton-class EC2, managed RDS.

## What the prompt asks for
Treat the text after the command as the task. If the prompt is empty, report
the current `devops` summary and `infrastructure` intent, then ask what to
change. Do not invent a task.

Stay in `infra/` for IaC. Touch a role slot only when the prompt is about
wiring an app to that infrastructure (domains, env, health checks), and present
that file plan before writing.

Do not run `cdk deploy`, create cloud resources, or change a live account
unless the prompt explicitly asks for that and the user has approved the plan.
Init copies the blueprint; it does not deploy.

## Attached processes
Repetitive infrastructure jobs are **processes** listed below. They stay on
this command. Do not add a new slash command for a process that belongs here.

When the prompt matches a registered process, run that process. When it does
not, handle it as a one-off using the hosting guide and the recorded `devops`
definition.

### Registered processes

None yet.

Add a process by editing this file (via `/otto-tooling`) with:

- **Name** — short slug
- **When** — the prompt phrases that select it
- **Steps** — the repeatable procedure

Do not invent a process that is not listed here.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. AWS is the only devops target at root.
Never auto-commit. Never execute an AWS service update or a Terraform apply/destroy
(constraints #17 and #18). Print each command for the user's terminal. An explicit
request does not authorize the agent to run it. Honor "not yet mapped" roles from
`otto_describe_stack`.
