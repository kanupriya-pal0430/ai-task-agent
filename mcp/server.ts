/**
 * npm run mcp
 * An MCP server that gives the SAME tools to any MCP client, such as Claude or Cursor.
 * It talks over stdin and stdout, so never use console.log here. It would break the protocol.
 * It keeps its own board in board.json. It does not share the board in the browser.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { runTool, SAMPLE_TASKS, toolSchemas, type Task, type ToolName } from '../lib/board';

const file = process.env.BOARD_FILE || new URL('../board.json', import.meta.url);

async function load(): Promise<Task[]> {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return SAMPLE_TASKS;
    throw error;
  }
}

const server = new McpServer({ name: 'task-board', version: '1.0.0' });

// Run one call at a time, so two calls cannot overwrite each other's file
let queue: Promise<unknown> = Promise.resolve();

for (const name of Object.keys(toolSchemas) as ToolName[]) {
  const { description, inputSchema } = toolSchemas[name];
  server.registerTool(
    name,
    {
      description,
      inputSchema: inputSchema.shape,
      // Hints for the client. A good client asks the user before a destructive tool.
      annotations: { readOnlyHint: name === 'listTasks', destructiveHint: name === 'deleteTask' },
    },
    (input: unknown) => {
      const call = queue.then(async () => {
        const before = await load();
        const { tasks, result } = runTool(before, name, input);
        if (tasks !== before) await writeFile(file, JSON.stringify(tasks, null, 2));
        return { content: [{ type: 'text' as const, text: JSON.stringify(result) }] };
      });
      queue = call.catch(() => {});
      return call;
    },
  );
}

await server.connect(new StdioServerTransport());
