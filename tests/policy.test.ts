import { expect, test } from 'vitest';
import { approvalReason } from '@/lib/policy';
import { runInfo } from '@/lib/run-info';
import type { AgentMessage } from '@/lib/agent-tools';

const base = { mode: 'normal', changesSoFar: 0, planApproved: false } as const;

test('delete always asks, even with an approved plan', () => {
  expect(approvalReason('deleteTask', { ...base, planApproved: true })).toBeTruthy();
});
test('many changes ask, unless there is a plan', () => {
  expect(approvalReason('updateTask', { ...base, changesSoFar: 3 })).toBeNull();
  expect(approvalReason('updateTask', { ...base, changesSoFar: 4 })).toBeTruthy();
  expect(approvalReason('updateTask', { ...base, changesSoFar: 4, planApproved: true })).toBeNull();
});
test('careful mode asks for every change but not for reading', () => {
  expect(approvalReason('createTask', { ...base, mode: 'careful' })).toBeTruthy();
  expect(approvalReason('listTasks', { ...base, mode: 'careful' })).toBeNull();
});
test('run info counts real changes only', () => {
  const part = (type: string, output: unknown) => ({ type, toolCallId: crypto.randomUUID(), state: 'output-available', input: {}, output });
  const message = {
    id: 'm', role: 'assistant',
    parts: [part('tool-listTasks', []), part('tool-proposePlan', { approved: true }), part('tool-createTask', {}), part('tool-deleteTask', { rejected: true })],
  } as unknown as AgentMessage;
  expect(runInfo(message)).toEqual({ changes: 1, planApproved: true });
});
