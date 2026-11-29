---
name: Terminal safety
description: Guardrails for commands an agent may run in this project.
otto-managed: cline-rule
---

# Terminal safety

- Never run destructive commands without asking: `rm -rf`, `git push --force`, `git reset --hard`, `DROP TABLE`, truncate.
- Never push or deploy a repository. Print the command and stop.
- Never create, update, delete, or upload an AWS service. Read-only AWS calls are allowed.
- Never run `terraform apply` or `terraform destroy` (including OpenTofu and Terragrunt). `terraform plan` is allowed.
- Never run migrations, or undo them, against a non-local database without explicit approval. For Sequelize that includes `db:migrate` and `db:migrate:undo`.
- Prefer yarn when `yarn.lock` exists. Prefer npm when `package-lock.json` exists.
- Do not run `pod install`, native builds (`react-native run-android`, `react-native run-ios`, Gradle), or emulator or simulator launches without confirming first.

# Workflow

- Explain any command's effect before running it.
- Stop and summarize if the same command fails twice rather than retrying in a loop.
