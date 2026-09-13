import React from 'react';
import { ApolloProvider } from '@apollo/client';
import { apolloClient } from './src/API/apolloClient';
import TodoListScreen from './src/views/TodoList/TodoListScreen';

export default function App() {
  return (
    <ApolloProvider client={apolloClient}>
      <TodoListScreen />
    </ApolloProvider>
  );
}
