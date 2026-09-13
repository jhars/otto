import express from 'express';
import cors from 'cors';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import { makeExecutableSchema } from '@graphql-tools/schema';
import { Sequelize } from 'sequelize';
import dotenv from 'dotenv';
import bodyParser from 'body-parser';

import { todoTypeDefs } from './graphql/todo/typeDefs.mts';
import { todoResolvers } from './graphql/todo/resolvers.mts';
import { initTodo } from './models/Todo.mts';

dotenv.config();

const PORT = process.env.PORT || 4000;
const DB_NAME = process.env.DB_NAME || '{{DB_NAME}}';
const DB_USER = process.env.DB_USER || process.env.USER || 'postgres';
const DB_PASS = process.env.DB_PASSWORD || '';
const DB_HOST = process.env.DB_HOST || 'localhost';

const sequelize = new Sequelize(DB_NAME, DB_USER, DB_PASS, {
  host: DB_HOST,
  dialect: 'postgres',
  logging: false,
});

initTodo(sequelize);

const schema = makeExecutableSchema({
  typeDefs: [todoTypeDefs],
  resolvers: [todoResolvers],
});

const server = new ApolloServer({ schema });

async function start() {
  try {
    await sequelize.authenticate();
    console.log('✅ Database connected');
  } catch (err) {
    console.error('❌ Database connection failed:', (err as Error).message);
    process.exit(1);
  }

  await server.start();

  const app = express();
  app.use(cors());
  app.use(bodyParser.json());
  app.use('/graphql', expressMiddleware(server));

  app.listen(PORT, () => {
    console.log(`🚀 Server ready at http://localhost:${PORT}/graphql`);
  });
}

start();
