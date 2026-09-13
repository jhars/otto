---
description: Start a new full-stack feature (new tables, resolvers, queries/mutations)
---

Use the `gql_build_feature` MCP tool with `action: "start"` to begin building a NEW feature.

Prompt the user: "What new feature would you like to build? Describe it in 2-5 sentences. This will create new database tables, GraphQL resolvers, and queries/mutations."

Then call:
- `gql_build_feature` with `action: "start"` and their description

The wizard will guide through creating:
- New database tables (with migrations)
- New GraphQL resolvers
- New query/mutation schemas (server and client)
- Potentially new React Native components

Focus on NEW entities and features, not updates to existing ones.
