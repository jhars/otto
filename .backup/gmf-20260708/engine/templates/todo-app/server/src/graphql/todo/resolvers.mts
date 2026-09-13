import { Todo } from '../../models/Todo.mts';
import { Op } from 'sequelize';

export const todoResolvers = {
  Query: {
    todos: async (_: unknown, { filter, sort }: { filter?: any; sort?: any }) => {
      const where: any = {};

      if (filter) {
        if (filter.completed !== undefined) where.completed = filter.completed;
        if (filter.priority) where.priority = filter.priority;
        if (filter.search) {
          where[Op.or] = [
            { title: { [Op.iLike]: `%${filter.search}%` } },
            { description: { [Op.iLike]: `%${filter.search}%` } },
          ];
        }
      }

      const order: any[] = sort
        ? [[sort.field, sort.direction]]
        : [['createdAt', 'DESC']];

      return Todo.findAll({ where, order });
    },

    todo: async (_: unknown, { id }: { id: number }) => {
      return Todo.findByPk(id);
    },
  },

  Mutation: {
    createTodo: async (_: unknown, { input }: { input: any }) => {
      return Todo.create(input);
    },

    updateTodo: async (_: unknown, { id, input }: { id: number; input: any }) => {
      const todo = await Todo.findByPk(id);
      if (!todo) throw new Error(`Todo with id ${id} not found`);
      await todo.update(input);
      return todo;
    },

    deleteTodo: async (_: unknown, { id }: { id: number }) => {
      const todo = await Todo.findByPk(id);
      if (!todo) throw new Error(`Todo with id ${id} not found`);
      await todo.destroy();
      return true;
    },

    toggleTodo: async (_: unknown, { id }: { id: number }) => {
      const todo = await Todo.findByPk(id);
      if (!todo) throw new Error(`Todo with id ${id} not found`);
      await todo.update({ completed: !todo.completed });
      return todo;
    },
  },
};
