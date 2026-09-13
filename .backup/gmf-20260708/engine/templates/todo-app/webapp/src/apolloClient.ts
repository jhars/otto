import { ApolloClient, InMemoryCache, HttpLink } from '@apollo/client';

const SERVER_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/graphql';

export const apolloClient = new ApolloClient({
  link: new HttpLink({ uri: SERVER_URL }),
  cache: new InMemoryCache(),
});
