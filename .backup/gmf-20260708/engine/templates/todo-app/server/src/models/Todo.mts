import { DataTypes, Model, Sequelize } from 'sequelize';

export class Todo extends Model {
  declare id: number;
  declare title: string;
  declare description: string | null;
  declare completed: boolean;
  declare priority: 'low' | 'medium' | 'high';
  declare createdAt: Date;
  declare updatedAt: Date;
}

export function initTodo(sequelize: Sequelize) {
  Todo.init(
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      title: { type: DataTypes.STRING(255), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: true },
      completed: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      priority: { type: DataTypes.ENUM('low', 'medium', 'high'), allowNull: false, defaultValue: 'medium' },
    },
    { sequelize, tableName: 'todos', timestamps: true },
  );
  return Todo;
}
