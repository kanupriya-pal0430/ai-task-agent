import type { agentTools, AgentMessage } from '@/lib/agent-tools';
import type { Task } from '@/lib/board';

type Part = Extract<AgentMessage['parts'][number], { toolCallId: string }>;
type Decide = (tool: keyof typeof agentTools, toolCallId: string, input: unknown, approved: boolean) => void;

interface Props {
  part: Part;
  /** Set when the policy stopped this call. */
  reason?: string;
  titleOf: (id: string) => string;
  onDecide: Decide;
}

/** Shows one step of the agent, so the user can see what it does and why it waits. */
export function Step({ part, reason, titleOf, onDecide }: Props) {
  if (part.type === 'dynamic-tool') return null;

  if (part.state === 'input-available' && (reason || part.type === 'tool-proposePlan')) {
    const tool = part.type.slice(5) as keyof typeof agentTools;
    const decide = (approved: boolean) => onDecide(tool, part.toolCallId, part.input, approved);
    const isDelete = part.type === 'tool-deleteTask';
    return (
      <div className={`approval ${isDelete ? 'risky' : ''}`} role="group" aria-label="Approval needed">
        {part.type === 'tool-proposePlan' ? (
          <>
            <strong>Plan</strong>
            <ol>{part.input.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
          </>
        ) : (
          <>
            <strong>{describe(part, titleOf)}</strong>
            <p className="muted">{reason}</p>
          </>
        )}
        <div className="suggestions">
          <button className={isDelete ? 'btn danger' : 'btn primary'} onClick={() => decide(true)}>
            {isDelete ? 'Delete task' : part.type === 'tool-proposePlan' ? 'Start' : 'Allow'}
          </button>
          <button className="btn" onClick={() => decide(false)}>{isDelete ? 'Keep it' : 'No'}</button>
        </div>
      </div>
    );
  }
  if (part.state === 'output-error') return <p className="step failed">{part.errorText}</p>;
  if (part.state !== 'output-available') return null;

  const rejected = (part.output as { rejected?: boolean } | null)?.rejected;
  return <p className={`step ${rejected ? 'muted' : ''}`}>{rejected ? `Rejected: ${describe(part, titleOf)}` : `✓ ${report(part)}`}</p>;
}

type StaticPart = Exclude<Part, { type: 'dynamic-tool' }>;

/** What the agent WANTS to do. Uses the input. */
function describe(part: StaticPart, titleOf: (id: string) => string): string {
  if (part.state === 'input-streaming' || !part.input) return '';
  switch (part.type) {
    case 'tool-createTask':
      return `Create "${part.input.title}" (${part.input.priority})`;
    case 'tool-updateTask': {
      const { id, status, priority, title } = part.input;
      const changes = [status && `status ${status}`, priority && `priority ${priority}`, title && `title "${title}"`];
      return `Change "${titleOf(id)}": ${changes.filter(Boolean).join(', ')}`;
    }
    case 'tool-deleteTask':
      return `Delete "${titleOf(part.input.id)}"`;
    case 'tool-proposePlan':
      return 'the plan';
    default:
      return 'Read the board';
  }
}

/** What really happened. Uses the output. */
function report(part: StaticPart): string {
  switch (part.type) {
    case 'tool-createTask': {
      const t = part.output as Task;
      return `Created ${t.id}: ${t.title} (${t.priority})`;
    }
    case 'tool-updateTask': {
      const t = part.output as Task;
      return `Updated ${t.id}: ${t.title}, now ${t.status}, ${t.priority}`;
    }
    case 'tool-deleteTask':
      return `Deleted: ${(part.output as { title: string }).title}`;
    case 'tool-proposePlan':
      return 'Plan approved';
    default:
      return 'Read the board';
  }
}

export function RoundTotals({ message }: { message: AgentMessage }) {
  const rounds = message.parts.flatMap((p) => (p.type === 'data-round' ? [p.data] : []));
  if (!rounds.length) return null;
  const sum = (key: 'ms' | 'inputTokens' | 'outputTokens') => rounds.reduce((n, r) => n + r[key], 0);
  const cost = rounds.every((r) => r.cost !== null) ? rounds.reduce((n, r) => n + (r.cost ?? 0), 0) : null;
  return (
    <details className="trace">
      <summary>{rounds.length} model calls · {(sum('ms') / 1000).toFixed(1)} s</summary>
      <ol>
        {rounds.map((r, i) => (
          <li key={i}>{r.ms} ms, {r.inputTokens} tokens in, {r.outputTokens} out</li>
        ))}
      </ol>
      {/* Input grows every round, because each call sends the whole history again */}
      <p>Total: {sum('inputTokens')} tokens in, {sum('outputTokens')} out{cost !== null && `, $${cost.toFixed(5)}`}</p>
    </details>
  );
}
