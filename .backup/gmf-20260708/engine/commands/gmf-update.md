---
description: Update an existing full-stack feature (add columns, update resolvers/queries/mutations)
---

Use the `gql_build_feature` MCP tool, but first gather information about what to UPDATE.

Prompt the user: "What existing feature do you want to update? Which entity/table? What changes do you want to make? (e.g., add columns, update queries, modify resolvers)"

Then:
1. Identify the existing entity/table name
2. Use `gql_build_feature` with `action: "start"` but frame it as an update
3. Guide toward `action: "add_field"` for new columns
4. The generation will create ADD COLUMN migrations instead of CREATE TABLE
5. Update existing resolvers/queries/mutations rather than creating new ones

Focus on MODIFYING existing features, not creating new ones.
