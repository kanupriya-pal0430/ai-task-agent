import type { ToolName } from './board';

export const MODES = {
  careful: 'Ask before every change',
  normal: 'Ask before risky changes',
} as const;
export type Mode = keyof typeof MODES;

/** More changes than this in one request need a click, unless the user approved a plan. */
export const FREE_CHANGES = 4;

/**
 * Decides in CODE if a tool call must wait for the user, and says why.
 * A rule in the prompt is a wish. The model can forget it, or a text can talk it out of it.
 */
export function approvalReason(
  tool: ToolName,
  { mode, changesSoFar, planApproved }: { mode: Mode; changesSoFar: number; planApproved: boolean },
): string | null {
  if (tool === 'listTasks') return null;
  if (tool === 'deleteTask') return 'Deletes always need your approval.';
  if (mode === 'careful') return 'Careful mode asks before every change.';
  if (changesSoFar >= FREE_CHANGES && !planApproved) return `The agent already made ${changesSoFar} changes.`;
  return null;
}
