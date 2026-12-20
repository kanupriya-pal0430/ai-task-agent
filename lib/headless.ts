import { generateText, isStepCount, tool, type LanguageModel, type ToolSet } from 'ai';
import { agentTools, MAX_STEPS } from './agent-tools';
import { INSTRUCTIONS } from './agent-prompt';
import { runTool, SAMPLE_TASKS, toolSchemas, type Task, type ToolName } from './board';

/**
 * Runs the same agent without a browser, so evals can test it.
 * `approve` plays the user and answers every approval question.
 */
export async function runAgent(model: LanguageModel, request: string, approve: (tool: string) => boolean, start: Task[] = SAMPLE_TASKS) {
  let tasks = start;
  const calls: string[] = [];
  const rejected = { rejected: true, reason: 'The user rejected this.' };

  const tools: ToolSet = {
    proposePlan: tool({
      ...agentTools.proposePlan,
      execute: async () => {
        calls.push('proposePlan');
        return approve('proposePlan') ? { approved: true } : rejected;
      },
    }),
  };
  for (const name of Object.keys(toolSchemas) as ToolName[]) {
    tools[name] = tool({
      description: toolSchemas[name].description,
      inputSchema: toolSchemas[name].inputSchema as typeof toolSchemas.listTasks.inputSchema,
      execute: async (input: unknown) => {
        calls.push(name);
        if (name === 'deleteTask' && !approve(name)) return rejected;
        const done = runTool(tasks, name, input);
        tasks = done.tasks;
        return done.result;
      },
    });
  }
  const { text, totalUsage } = await generateText({
    model, instructions: INSTRUCTIONS, prompt: request, tools, stopWhen: isStepCount(MAX_STEPS),
  });
  return { tasks, calls, text, tokens: totalUsage.totalTokens ?? 0 };
}
