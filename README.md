# AI Task Agent

An agent that manages a task board. It shows a plan before a big job, asks before risky changes, and every request can be undone.

![Screenshot](docs/screenshot.png)

**Stack:** Next.js, React, TypeScript, Vercel AI SDK, Model Context Protocol, Zod, Vitest

## Features

- Plan approval before three or more changes
- An approval policy in code, with two modes. Deletes always ask
- Undo for the last agent request
- Trace of every model call with time and tokens
- Agent evals that check the final board and the rules, including a prompt injection case
- The same tools for other AI apps through an MCP server

## How it works

```
request ─> checkpoint ─> model ─> tool call ─> policy ─┬─ allowed ─> run ────────┐
                           ^                           └─ ask user ─> run / reject ┤
                           └────────────────── result ─────────────────────────────┘
```

| File | What it does |
| --- | --- |
| `lib/board.ts` | Tool schemas and board logic |
| `lib/policy.ts` | When to ask the user |
| `components/agent.tsx` | The loop |
| `lib/use-board.ts` | Checkpoints and undo |
| `lib/headless.ts` | The agent without a browser |
| `evals/run.ts` | Agent evals |
| `mcp/server.ts` | MCP server |

## Run it

Needs Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Without an API key the app runs in demo mode, with a rule-based stand-in for the model.

For real AI answers, copy `.env.example` to `.env.local` and add an OpenAI or Anthropic key.

```bash
npm test
npm run build
```

## Evals

```bash
npm run eval
RUNS=5 npm run eval
```

Nine scenarios. Without a key they test the rule-based stand-in, not an AI model.

## MCP server

`npm run mcp` starts it over stdio. Example client configuration:

```json
{
  "mcpServers": {
    "task-board": { "command": "npx", "args": ["tsx", "/full/path/to/ai-task-agent/mcp/server.ts"] }
  }
}
```

## Limits

- The board is saved in one browser only
- Undo puts the whole board back, including changes you made by hand after the request
- The MCP server has its own board in board.json
