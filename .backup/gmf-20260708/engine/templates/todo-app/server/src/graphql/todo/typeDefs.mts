export const todoTypeDefs = `#graphql
  enum Priority {
    low
    medium
    high
  }

  enum TodoSortField {
    createdAt
    title
    priority
    completed
  }

  enum SortDirection {
    ASC
    DESC
  }

  type Todo {
    id: Int!
    title: String!
    description: String
    completed: Boolean!
    priority: Priority!
    createdAt: String!
    updatedAt: String!
  }

  input CreateTodoInput {
    title: String!
    description: String
    priority: Priority
  }

  input UpdateTodoInput {
    title: String
    description: String
    completed: Boolean
    priority: Priority
  }

  input TodoFilterInput {
    completed: Boolean
    priority: Priority
    search: String
  }

  input TodoSortInput {
    field: TodoSortField!
    direction: SortDirection!
  }

  type Query {
    todos(filter: TodoFilterInput, sort: TodoSortInput): [Todo!]!
    todo(id: Int!): Todo
  }

  type Mutation {
    createTodo(input: CreateTodoInput!): Todo!
    updateTodo(id: Int!, input: UpdateTodoInput!): Todo!
    deleteTodo(id: Int!): Boolean!
    toggleTodo(id: Int!): Todo!
  }
`;
