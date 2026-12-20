import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  safeValidateUIMessages,
  streamText,
  toUIMessageStream,
} from 'ai';
import { INSTRUCTIONS } from '@/lib/agent-prompt';
import { agentTools, MAX_STEPS, type AgentMessage } from '@/lib/agent-tools';
import { costOf } from '@/lib/cost';
import { demoModel } from '@/lib/demo';
import { getModel } from '@/lib/model';
import { createRateLimiter, limitResponse } from '@/lib/rate-limit';

export const maxDuration = 60;

// Every round of the agent loop is one request, so this is higher than for a chat
const allow = createRateLimiter(30, 1 / 2);

export async function POST(request: Request) {
  const blocked = limitResponse(request, allow);
  if (blocked) return blocked;
  const body = await request.json().catch(() => null);
  const checked = await safeValidateUIMessages<AgentMessage>({ messages: body?.messages, tools: agentTools });
  if (!checked.success || checked.data.length > 60) {
    return Response.json({ error: 'Invalid messages' }, { status: 400 });
  }

  // Each round of tool calls is one request. Count the rounds and take the tools away at the limit.
  const last = checked.data.at(-1);
  const rounds = last?.role === 'assistant' ? last.parts.filter((p) => p.type === 'step-start').length : 0;

  const stream = createUIMessageStream<AgentMessage>({
    // originalMessages: add new steps to the same assistant message
    originalMessages: checked.data,
    execute: async ({ writer }) => {
      const start = performance.now();
      const result = streamText({
        model: getModel(demoModel),
        instructions: INSTRUCTIONS,
        messages: await convertToModelMessages(checked.data, { ignoreIncompleteToolCalls: true }),
        tools: agentTools,
        toolChoice: rounds >= MAX_STEPS ? 'none' : 'auto',
        abortSignal: request.signal,
        onEnd: ({ usage }) =>
          writer.write({
            type: 'data-round',
            data: {
              ms: Math.round(performance.now() - start),
              inputTokens: usage.inputTokens ?? 0,
              outputTokens: usage.outputTokens ?? 0,
              cost: costOf(usage.inputTokens ?? 0, usage.outputTokens ?? 0),
            },
          }),
      });
      writer.merge(toUIMessageStream({ stream: result.stream, originalMessages: checked.data }));
    },
    onError: (error) => {
      console.error(error);
      return 'The agent had a problem. Please try again.';
    },
  });
  return createUIMessageStreamResponse({ stream });
}
