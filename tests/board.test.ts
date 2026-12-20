import { expect, test } from 'vitest';
import { runTool, SAMPLE_TASKS } from '@/lib/board';

test('creates a task with the next id and does not change the old array', () => {
  const { tasks, result } = runTool(SAMPLE_TASKS, 'createTask', { title: 'Ship it', priority: 'high' });
  expect(result).toMatchObject({ id: 'T-5', status: 'todo' });
  expect(tasks).toHaveLength(5);
  expect(SAMPLE_TASKS).toHaveLength(4);
});

test('null keeps the old value', () => {
  const { result } = runTool(SAMPLE_TASKS, 'updateTask', { id: 'T-1', status: 'done', priority: null, title: null });
  expect(result).toMatchObject({ status: 'done', priority: 'high', title: 'Fix login bug on Safari' });
});

test('unknown id and bad input throw', () => {
  expect(() => runTool(SAMPLE_TASKS, 'deleteTask', { id: 'T-99' })).toThrow('does not exist');
  expect(() => runTool(SAMPLE_TASKS, 'createTask', { title: '', priority: 'urgent' })).toThrow();
});
