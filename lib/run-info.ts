import type { AgentMessage } from './agent-tools';

/**
 * Everything the policy needs is already in the messages. So we calculate it from there
 * and do not keep a second copy in state, which could become wrong.
 */
export function runInfo(message: AgentMessage | undefined) {
  let changes = 0;
  let planApproved = false;
  for (const part of message?.role === 'assistant' ? message.parts : []) {
    if (!('toolCallId' in part) || part.state !== 'output-available') continue;
    const rejected = (part.output as { rejected?: boolean } | null)?.rejected;
    if (part.type === 'tool-proposePlan') planApproved = !rejected;
    else if (part.type !== 'tool-listTasks' && !rejected) changes++;
  }
  return { changes, planApproved };
}
