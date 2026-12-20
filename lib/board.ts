import { z } from 'zod';

export const STATUSES = ['todo', 'doing', 'done'] as const;
export const PRIORITIES = ['low', 'medium', 'high'] as const;

export interface Task {
  id: string;
  title: string;
  status: (typeof STATUSES)[number];
  priority: (typeof PRIORITIES)[number];
}

const id = z.string().describe('Task id like T-1. Use listTasks to find it.');

/** One set of board tools, used by the chat agent AND by the MCP server. */
export const toolSchemas = {
  listTasks: {
    description: 'Read all tasks on the board. Call this first when you need a task id.',
    inputSchema: z.object({}),
  },
  createTask: {
    description: 'Add one task to the To do column.',
    inputSchema: z.object({ title: z.string().min(1).max(120), priority: z.enum(PRIORITIES) }),
  },
  updateTask: {
    description: 'Change the status, priority or title of a task. Use null for fields that stay the same.',
    inputSchema: z.object({
      id,
      status: z.enum(STATUSES).nullable(),
      priority: z.enum(PRIORITIES).nullable(),
      title: z.string().min(1).max(120).nullable(),
    }),
  },
  deleteTask: {
    description: 'Delete a task forever. The user must approve this.',
    inputSchema: z.object({ id }),
  },
} as const;

export type ToolName = keyof typeof toolSchemas;

/** Pure function: board in, new board and result out. Easy to test, no React, no AI. */
export function runTool(tasks: Task[], name: ToolName, input: unknown): { tasks: Task[]; result: unknown } {
  switch (name) {
    case 'listTasks':
      return { tasks, result: tasks };
    case 'createTask': {
      const { title, priority } = toolSchemas.createTask.inputSchema.parse(input);
      const next = Math.max(0, ...tasks.map((t) => Number(t.id.slice(2)))) + 1;
      const task: Task = { id: `T-${next}`, title, priority, status: 'todo' };
      return { tasks: [...tasks, task], result: task };
    }
    case 'updateTask': {
      const { id, ...changes } = toolSchemas.updateTask.inputSchema.parse(input);
      const old = find(tasks, id);
      const task: Task = {
        ...old,
        status: changes.status ?? old.status,
        priority: changes.priority ?? old.priority,
        title: changes.title ?? old.title,
      };
      return { tasks: tasks.map((t) => (t.id === id ? task : t)), result: task };
    }
    case 'deleteTask': {
      const { id } = toolSchemas.deleteTask.inputSchema.parse(input);
      const task = find(tasks, id);
      return { tasks: tasks.filter((t) => t.id !== id), result: { deleted: task.id, title: task.title } };
    }
  }
}

function find(tasks: Task[], id: string): Task {
  const task = tasks.find((t) => t.id === id);
  // A clear message helps the model correct itself in the next step
  if (!task) throw new Error(`Task ${id} does not exist. Call listTasks to see the ids.`);
  return task;
}

export const SAMPLE_TASKS: Task[] = [
  { id: 'T-1', title: 'Fix login bug on Safari', status: 'doing', priority: 'high' },
  { id: 'T-2', title: 'Write release notes', status: 'todo', priority: 'low' },
  { id: 'T-3', title: 'Update the logo', status: 'todo', priority: 'medium' },
  { id: 'T-4', title: 'Set up error tracking', status: 'done', priority: 'medium' },
];
