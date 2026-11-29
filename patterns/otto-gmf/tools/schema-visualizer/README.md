# Schema Visualizer 🔮

Interactive force-directed graph of an otto-gmf server schema.

Visualize the relationships between:
- **GraphQL Types** - Types, Inputs, Enums, Scalars, Queries, Mutations
- **Sequelize Models** - ORM models with their attributes
- **Database Tables** - Physical storage layer

## Quick Start

```bash
# Navigate to the visualizer
cd patterns/otto-gmf/tools/schema-visualizer

# Install dependencies
npm install

# Parse the schema (generates JSON data files)
npm run parse

# Start the dev server
npm start
```

The visualizer will open at [http://localhost:3030](http://localhost:3030)

## Views

### 📊 GraphQL Types Only
Shows only GraphQL type definitions and their relationships:
- Types and their field connections
- Input types used by mutations
- Enums and scalars
- Query and Mutation operations

### 🔗 GraphQL + Models
Combines GraphQL types with Sequelize models:
- All GraphQL types
- Sequelize models with attributes
- Links between models and their GraphQL representations

### 🏗️ Full Stack (DB → Models → GraphQL)
Complete data flow visualization:
- Database tables
- Sequelize models
- GraphQL types
- Relationship chain from storage to API

## Features

- **Interactive Zoom/Pan** - Scroll to zoom, drag to pan
- **Node Selection** - Click any node to see details
- **Connected Highlighting** - Selected nodes highlight their connections
- **Search** - Filter nodes by name
- **Attribute Display** - View model/type fields
- **Relationship Labels** - See how nodes connect

## Regenerating Data

When you make changes to your schema, regenerate the data:

```bash
npm run parse
```

This parses:
- `server/src/graphql/*/types.mts` - GraphQL types
- `server/src/graphql/*/queries.mts` - GraphQL queries
- `server/src/graphql/*/mutations.mts` - GraphQL mutations
- `server/src/models/*.ts` - Sequelize models
- `server/src/models/init-models.ts` - Model relationships

## Color Legend

| Color | Type |
|-------|------|
| 🔴 Coral | GraphQL Type |
| 🟢 Teal | Input Type |
| 🟡 Yellow | Enum |
| 🟢 Light Green | Scalar |
| 🟢 Mint | Query |
| 🟣 Plum | Mutation |
| 🔵 Slate Blue | Sequelize Model |
| 🔵 Sky Blue | Database Table |

## Tech Stack

- [React](https://reactjs.org/)
- [react-force-graph-2d](https://github.com/vasturiano/react-force-graph)
- [Vite](https://vitejs.dev/)
- [D3.js](https://d3js.org/) (via react-force-graph)
