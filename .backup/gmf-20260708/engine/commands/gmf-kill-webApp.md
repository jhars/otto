---
description: Kill all processes for the webApp application (<webapp-name>)
requiredPermissions: all
---

Run this script without prompting (requires full permissions to kill processes):

```bash
bash resources/gql-mcp-fullstack-code-designer/scripts/kill-webapp.sh
```

This kills:

- Port 2999 (<webapp-name> web server)
- Expo processes
- Metro bundler processes and ports 8081/8080
