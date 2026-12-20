'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithToolCalls } from 'ai';
import { useEffect, useRef, useState } from 'react';
import { agentTools, type AgentMessage } from '@/lib/agent-tools';
import type { ToolName } from '@/lib/board';
import { approvalReason, MODES, type Mode } from '@/lib/policy';
import { runInfo } from '@/lib/run-info';
import { useBoard } from '@/lib/use-board';
import { Board } from './board';
import { RoundTotals, Step } from './step';

const SUGGESTIONS = [
  'Create a high priority task to test payments, move the login bug to done, and delete the logo task',
  'Move release notes to doing',
  'What is still open?',
];
const transport = new DefaultChatTransport<AgentMessage>({ api: '/api/agent' });

export function Agent({ isDemo }: { isDemo: boolean }) {
  const board = useBoard();
  const [mode, setMode] = useState<Mode>('normal');
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  /** Changes since the user pressed send. A ref, because several tools can run before a render. */
  const changesRef = useRef(0);
  const planRef = useRef(false);

  const { messages, sendMessage, addToolOutput, status, stop, error, regenerate } = useChat<AgentMessage>({
    transport,
    // This line makes the loop: when every tool has a result, send them to the model for the next step
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    onToolCall({ toolCall }) {
      // A plan always waits for the buttons in <Step>
      if (toolCall.dynamic || toolCall.toolName === 'proposePlan') return;
      const reason = approvalReason(toolCall.toolName, {
        mode,
        changesSoFar: changesRef.current,
        planApproved: planRef.current,
      });
      if (reason) setReasons((r) => ({ ...r, [toolCall.toolCallId]: reason }));
      else execute(toolCall.toolName, toolCall.toolCallId, toolCall.input);
    },
  });
  useEffect(() => {
    planRef.current = runInfo(messages.at(-1)).planApproved;
    // Braces matter: newer browsers return a promise here, and an effect must not return one
    void endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages]);

  function execute(tool: ToolName, toolCallId: string, toolInput: unknown) {
    try {
      const output = board.run(tool, toolInput);
      if (tool !== 'listTasks') changesRef.current++;
      // No await here: waiting inside onToolCall would block the stream
      void addToolOutput({ tool, toolCallId, output });
    } catch (e) {
      // The model sees the error and can fix its next call
      void addToolOutput({
        tool, toolCallId, state: 'output-error',
        errorText: e instanceof Error ? e.message : 'Tool failed',
      });
    }
  }

  const decide = (tool: keyof typeof agentTools, toolCallId: string, toolInput: unknown, approved: boolean) => {
    if (!approved) void addToolOutput({ tool, toolCallId, output: { rejected: true, reason: 'The user rejected this.' } });
    else if (tool === 'proposePlan') void addToolOutput({ tool, toolCallId, output: { approved: true } });
    else execute(tool, toolCallId, toolInput);
  };

  const busy = status === 'submitted' || status === 'streaming';
  const waiting =
    !busy && (messages.at(-1)?.parts.some((p) => 'toolCallId' in p && p.state === 'input-available') ?? false);

  const ask = (text: string) => {
    if (busy || waiting || !text.trim()) return;
    board.checkpoint(text.trim());
    changesRef.current = 0;
    planRef.current = false;
    void sendMessage({ text });
    setInput('');
  };
  const titleOf = (id: string) => board.tasks.find((t) => t.id === id)?.title ?? id;

  return (
    <main className="layout">
      <Board
        tasks={board.tasks}
        onMove={(id, s) => board.run('updateTask', { id, status: s, priority: null, title: null })}
        onReset={board.reset}
      />

      <section className="chat side" aria-label="Agent">
        <header className="chat-head">
          <h1>Task agent</h1>
          <select className="btn" aria-label="Approval mode" value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
            {Object.entries(MODES).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </header>
        {isDemo && <p className="demo-note">Demo mode: rules, not AI. Add an API key in .env.local.</p>}
        <div className="messages">
          {!messages.length && (
            <div className="empty">
              <p>Tell the agent what to change. It shows a plan before a big job and asks before it deletes.</p>
              <div className="suggestions">
                {SUGGESTIONS.map((s) => (
                  <button key={s} className="btn" onClick={() => ask(s)}>{s}</button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m) => (
            <div key={m.id} className={m.role === 'user' ? 'msg user' : 'msg steps'}>
              {m.parts.map((part, i) =>
                part.type === 'text' ? (
                  m.role === 'user' ? part.text : <p key={i}>{part.text}</p>
                ) : 'toolCallId' in part ? (
                  <Step key={part.toolCallId} part={part} reason={reasons[part.toolCallId]} titleOf={titleOf} onDecide={decide} />
                ) : null,
              )}
              {m.role === 'assistant' && <RoundTotals message={m} />}
            </div>
          ))}
          {busy && <p className="muted" role="status">Working…</p>}
          <div ref={endRef} />
        </div>
        {error && (
          <p className="error" role="alert">
            Something went wrong. <button className="btn" onClick={() => regenerate()}>Retry</button>
          </p>
        )}
        {board.undoable && !busy && !waiting && (
          <button className="btn" title={board.undoable.label} onClick={board.undo}>Undo the last request</button>
        )}
        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault();
            ask(input);
          }}
        >
          <input
            className="field"
            aria-label="Request"
            placeholder={waiting ? 'Answer the question first' : 'Move release notes to doing'}
            disabled={waiting}
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          {busy ? (
            <button type="button" className="btn danger" onClick={() => stop()}>Stop</button>
          ) : (
            <button className="btn primary" disabled={waiting || !input.trim()}>Send</button>
          )}
        </form>
      </section>
    </main>
  );
}
