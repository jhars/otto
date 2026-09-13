export async function up(queryInterface) {
  await queryInterface.bulkInsert('todos', [
    { title: 'Set up development environment', description: 'Install Node.js, PostgreSQL, and Expo CLI', completed: true, priority: 'high', createdAt: new Date(), updatedAt: new Date() },
    { title: 'Design the database schema', description: 'Create tables and relationships for the app', completed: true, priority: 'high', createdAt: new Date(), updatedAt: new Date() },
    { title: 'Build GraphQL API', description: 'Implement queries and mutations for todos', completed: false, priority: 'high', createdAt: new Date(), updatedAt: new Date() },
    { title: 'Create mobile app screens', description: 'Build todo list and detail views in React Native', completed: false, priority: 'medium', createdAt: new Date(), updatedAt: new Date() },
    { title: 'Build admin webApp', description: 'Create table view with sort and filter for managing todos', completed: false, priority: 'medium', createdAt: new Date(), updatedAt: new Date() },
    { title: 'Add user authentication', description: 'Integrate AWS Cognito or other auth provider', completed: false, priority: 'low', createdAt: new Date(), updatedAt: new Date() },
    { title: 'Write unit tests', description: 'Add Jest tests for resolvers and components', completed: false, priority: 'low', createdAt: new Date(), updatedAt: new Date() },
    { title: 'Deploy to staging', description: 'Set up CI/CD pipeline and deploy', completed: false, priority: 'low', createdAt: new Date(), updatedAt: new Date() },
  ]);
}

export async function down(queryInterface) {
  await queryInterface.bulkDelete('todos', null, {});
}
