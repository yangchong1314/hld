import * as http from 'http';
const WebSocket = require('ws');

interface StatusUpdate {
  status: 'red' | 'yellow' | 'green' | 'off';
}

interface MCPCallRequest {
  name: string;
  parameters: Record<string, unknown>;
}

interface MCPCallResponse {
  result?: unknown;
  error?: string;
}

let wsClient: any = null;

const connectToWebSocket = () => {
  const ws = new WebSocket('ws://localhost:8080');
  
  ws.on('open', () => {
    console.log('MCP Server connected to WebSocket');
    wsClient = ws;
  });
  
  ws.on('close', () => {
    console.log('MCP Server disconnected from WebSocket');
    wsClient = null;
    setTimeout(connectToWebSocket, 5000);
  });
  
  ws.on('error', () => {
    wsClient = null;
    setTimeout(connectToWebSocket, 5000);
  });
};

const handleSetStatus = (params: Record<string, unknown>): MCPCallResponse => {
  const status = params.status as string;
  
  if (!['red', 'yellow', 'green', 'off'].includes(status)) {
    return { error: `Invalid status: ${status}. Must be one of: red, yellow, green, off` };
  }
  
  if (wsClient && wsClient.readyState === WebSocket.OPEN) {
    wsClient.send(JSON.stringify({ status }));
    return { result: { success: true, message: `Status updated to ${status}` } };
  }
  
  return { error: 'Not connected to WebSocket server' };
};

const handleGetStatus = (): MCPCallResponse => {
  return { result: { message: 'Use set_status to update the status' } };
};

const handleCall = (request: MCPCallRequest): MCPCallResponse => {
  switch (request.name) {
    case 'set_status':
      return handleSetStatus(request.parameters);
    case 'get_status':
      return handleGetStatus();
    default:
      return { error: `Unknown function: ${request.name}` };
  }
};

const server = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json');
  
  if (req.method === 'POST' && req.url === '/mcp/call') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    
    req.on('end', () => {
      try {
        const request: MCPCallRequest = JSON.parse(body);
        const response = handleCall(request);
        res.statusCode = response.error ? 400 : 200;
        res.end(JSON.stringify(response));
      } catch (error) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
      }
    });
  } else if (req.method === 'GET' && req.url === '/mcp/describe') {
    const description = {
      name: 'hld_status_light',
      description: '用于控制 HLD 状态灯桌面插件',
      functions: [
        {
          name: 'set_status',
          description: 'Set the status of the AI agent',
          parameters: {
            status: {
              type: 'string',
              description: 'The status to set. Must be one of: red (停止), yellow (运行中), green (完成), off (空闲)',
              required: true
            }
          }
        },
        {
          name: 'get_status',
          description: 'Get information about the status indicator',
          parameters: {}
        }
      ]
    };
    res.end(JSON.stringify(description));
  } else {
    res.statusCode = 404;
    res.end(JSON.stringify({ error: 'Not found' }));
  }
});

const PORT = 8081;

server.listen(PORT, () => {
  console.log(`MCP Server running on http://localhost:${PORT}`);
  connectToWebSocket();
});