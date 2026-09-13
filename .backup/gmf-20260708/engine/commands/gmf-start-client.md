---
description: Start the client Metro bundler (non-debug mode)
runInTerminal: true
---

Run in terminal from the **client root** directory (as configured in `gql-mcp-fullstack-code-designer.config.json` → `client.root`):

```bash
cd <client-root> && CI=false npm run start
```

The agent should resolve `<client-root>` from the GMF config file before running.
