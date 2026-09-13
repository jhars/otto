---
description: Kill all server processes (GraphQL server, TypeScript watch, codegen watch, nodemon)
requiredPermissions: all
---

Run this script without prompting (requires full permissions to kill processes):

```bash
bash resources/gql-mcp-fullstack-code-designer/scripts/kill-server.sh
```

This kills:

- Port 4000 (GraphQL server)
- TypeScript watch processes (`tsc --watch` matching server process name)
- GraphQL codegen watch processes (`graphql-codegen --watch` matching server process name)
- nodemon processes (matching server process name)
- Server app processes (`node ... app.mjs` matching server process name)

The server process name is resolved from the GMF config (`server.processName` or `server.root` basename).
