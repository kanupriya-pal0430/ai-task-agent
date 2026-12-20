import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { expect, test } from 'vitest';

test('a real MCP client can list and call the tools', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'board-'));
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: ['--import', 'tsx', 'mcp/server.ts'],
      env: { ...(process.env as Record<string, string>), BOARD_FILE: path.join(dir, 'board.json') },
    }),
  );
  const { tools } = await client.listTools();
  expect(tools.map((t) => t.name)).toEqual(['listTasks', 'createTask', 'updateTask', 'deleteTask']);

  await client.callTool({ name: 'createTask', arguments: { title: 'From MCP', priority: 'low' } });
  const list = await client.callTool({ name: 'listTasks', arguments: {} });
  expect(JSON.stringify(list.content)).toContain('From MCP');

  const missing = await client.callTool({ name: 'deleteTask', arguments: { id: 'T-99' } });
  expect(missing.isError).toBe(true);
  await client.close();
}, 20_000);
