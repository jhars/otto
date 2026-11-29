# Archived GMF MCP server

This tree is the old `gql-generator` process (`src/`, `cli/`, `bin/`, `ai-model-throttle/`). It is kept so the pattern still has the source. `otto install` does not start it and does not register `gql-generator` or `gmf-hooks`.

Feature, schema, generation, Figma, and git work go through `otto-engine` and `patterns/otto-gmf/adapter`. Preflight, kill, migrate, model generation, and webApp create go through `patterns/otto-gmf/scripts` and the `otto-*` commands.
