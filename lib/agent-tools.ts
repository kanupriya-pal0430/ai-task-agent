import { tool, type InferUITools, type UIMessage } from 'ai';
import { z } from 'zod';
import { toolSchemas } from './board';

/**
 * No execute() here. The board lives in the browser, so the browser runs the tools
 * and sends the results back. See components/agent.tsx.
 */
const outputSchema = z.unknown();
export const agentTools = {
  listTasks: tool({ ...toolSchemas.listTasks, outputSchema }),
  createTask: tool({ ...toolSchemas.createTask, outputSchema }),
  updateTask: tool({ ...toolSchemas.updateTask, outputSchema }),
  deleteTask: tool({ ...toolSchemas.deleteTask, outputSchema }),
  // Not a board tool. It makes the agent show its plan before a big job, and wait for a yes.
  proposePlan: tool({
    description: 'Show the user your plan and wait for approval. Use it before 3 or more changes.',
    inputSchema: z.object({ steps: z.array(z.string()).min(1).max(12) }),
    outputSchema,
  }),
};

/** One model call. The UI shows these numbers so you can see where time and money go. */
export interface Round {
  ms: number;
  inputTokens: number;
  outputTokens: number;
  /** USD, or null when no price is set. */
  cost: number | null;
}

export type AgentMessage = UIMessage<never, { round: Round }, InferUITools<typeof agentTools>>;

/** The agent may call tools in at most this many rounds for one request. */
export const MAX_STEPS = 8;
