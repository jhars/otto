import React from 'react';
import { ApolloProvider } from '@apollo/client';
import { apolloClient } from './src/apolloClient';
import TodoAdmin from './src/TodoAdmin';

export default function App() {
  return (
    <ApolloProvider client={apolloClient}>
      <TodoAdmin />
    </ApolloProvider>
  );
}
