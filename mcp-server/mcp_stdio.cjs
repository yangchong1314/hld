#!/usr/bin/env node
/**
 * 各 MCP 客户端（Cursor、Claude Desktop、Windsurf 等）共用的 stdio 传输层。
 * 功能与 MCP_USAGE.md 中的 set_status / get_status 一致，经 WebSocket（端口见 config.json）控制桌面指示器。
 */
(async () => {
  const { McpServer } = await import('@modelcontextprotocol/sdk/server/mcp.js');
  const { StdioServerTransport } = await import('@modelcontextprotocol/sdk/server/stdio.js');
  const { z } = await import('zod');
  const { send_status } = require('./ws_client.js');

  const server = new McpServer({ name: 'hld_status_light', version: '0.1.0' });

  server.tool(
    'set_status',
    'Set the status of the AI agent indicator. red=停止/错误, yellow=运行中, green=完成, off=空闲',
    {
      status: z
        .enum(['red', 'yellow', 'green', 'off'])
        .describe('The status to set. Must be one of: red, yellow, green, off'),
    },
    async ({ status }) => {
      const response = await send_status(status);
      if (response.error) {
        return { content: [{ type: 'text', text: JSON.stringify({ error: response.error }) }] };
      }
      return { content: [{ type: 'text', text: JSON.stringify(response.result) }] };
    }
  );

  server.tool(
    'get_status',
    'Get information about the status indicator',
    {},
    async () => ({
      content: [{ type: 'text', text: JSON.stringify({ message: 'Use set_status to update the status' }) }],
    })
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
})().catch((error) => {
  console.error('[hld-status-light-mcp]', error);
  process.exit(1);
});
