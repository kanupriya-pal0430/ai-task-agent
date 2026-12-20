import type { Task } from './board';
import { createDemoModel, lastUserText, toolResults } from './demo-model';

const ACTION = /\b(create|add|move|mark|delete|remove)\b/i;

/** Rules that behave like a small agent: look at the board, act, then report. */
export const demoModel = createDemoModel((prompt) => {
  const text = lastUserText(prompt);
  const commands = text.split(/\s*(?:,|;|\band then\b|\bthen\b|\band\b(?=\s+(?:create|add|move|mark|delete|remove)\b))\s*/i).filter(Boolean);
  const results = toolResults(prompt);

  const list = results.find((r) => r.name === 'listTasks');
  const isAction = commands.some((c) => /^(please\s+)?(create|add|move|mark|delete|remove)\b/i.test(c));
  if (!list) return { text: isAction ? 'I will check the board first.' : undefined, toolCalls: [{ name: 'listTasks', input: {} }] };

  const tasks = list.value as unknown as Task[];
  const actions = commands.filter((c) => ACTION.test(c));
  const plan = results.find((r) => r.name === 'proposePlan');
  if (actions.length >= 3 && !plan) return { toolCalls: [{ name: 'proposePlan', input: { steps: actions.map((a) => a[0].toUpperCase() + a.slice(1)) } }] };
  if (plan && JSON.stringify(plan.value).includes('rejected')) return { text: 'Okay, I changed nothing. Tell me what to do differently.' };

  const done = results.filter((r) => r.name !== 'listTasks' && r.name !== 'proposePlan');
  const command = actions[done.length];

  if (command) {
    const words = (s: string): string[] => 
      (s.toLowerCase().match(/[a-z0-9-]+/g) ?? []).filter((w) => !['the', 'a', 'an', 'to', 'on', 'up', 'task'].includes(w));
    const target = tasks
      .map((t) => ({ t, score: words(t.title).filter((w) => words(command).includes(w)).length + (words(command).includes(t.id.toLowerCase()) ? 9 : 0) }))
      .sort((a, b) => b.score - a.score)[0];

    if (/\b(create|add)\b/i.test(command)) {
      const priority = command.match(/\b(low|medium|high)\b/i)?.[1].toLowerCase() ?? 'medium';
      const title = command
        .replace(/\b(please|create|add|an?|new|(low|medium|high)([ -]priority)?|task|to|called)\b/gi, ' ')
        .replace(/["'.]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (title) return { toolCalls: [{ name: 'createTask', input: { title: title[0].toUpperCase() + title.slice(1), priority } }] };
    }
    if (target?.score) {
      if (/\b(delete|remove)\b/i.test(command)) return { toolCalls: [{ name: 'deleteTask', input: { id: target.t.id } }] };
      const status = /\bdone\b|finish/i.test(command) ? 'done' : /doing|progress/i.test(command) ? 'doing' : 'todo';
      return { toolCalls: [{ name: 'updateTask', input: { id: target.t.id, status, priority: null, title: null } }] };
    }
    return { text: `I could not match "${command}" to a task on the board.` };
  }
  if (done.length) {
    const isRejected = (r: { value: unknown }) => JSON.stringify(r.value).includes('rejected');
    const changed = done.filter((r) => !isRejected(r)).length;
    const skipped = done.length - changed;
    return { text: `Done. I made ${changed} change${changed === 1 ? '' : 's'}${skipped ? ` and skipped ${skipped} that you rejected` : ''}.` };
  }
  const open = tasks.filter((t) => t.status !== 'done');
  const high = open.filter((t) => t.priority === 'high').map((t) => t.title);
  return { text: `You have ${open.length} open tasks.${high.length ? ` High priority: ${high.join(', ')}.` : ''}` };
});
