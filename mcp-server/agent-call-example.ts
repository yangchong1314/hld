import * as http from 'http';

interface MCPCallRequest {
  name: string;
  parameters: Record<string, unknown>;
}

interface MCPCallResponse {
  result?: unknown;
  error?: string;
}

class HLDStatusLight {
  private baseUrl: string;

  constructor(baseUrl: string = 'http://localhost:8081') {
    this.baseUrl = baseUrl;
  }

  async call(functionName: string, parameters: Record<string, unknown>): Promise<MCPCallResponse> {
    const request: MCPCallRequest = {
      name: functionName,
      parameters
    };

    return new Promise((resolve) => {
      const options = {
        hostname: 'localhost',
        port: 8081,
        path: '/mcp/call',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      };

      const req = http.request(options, (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch {
            resolve({ error: 'Invalid response' });
          }
        });
      });

      req.on('error', () => {
        resolve({ error: 'Connection failed' });
      });

      req.write(JSON.stringify(request));
      req.end();
    });
  }

  async setStatus(status: 'red' | 'yellow' | 'green' | 'off'): Promise<MCPCallResponse> {
    return this.call('set_status', { status });
  }

  async getStatus(): Promise<MCPCallResponse> {
    return this.call('get_status', {});
  }

  async describe(): Promise<unknown> {
    return new Promise((resolve) => {
      const options = {
        hostname: 'localhost',
        port: 8081,
        path: '/mcp/describe',
        method: 'GET',
      };

      const req = http.request(options, (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch {
            resolve({ error: 'Invalid response' });
          }
        });
      });

      req.on('error', () => {
        resolve({ error: 'Connection failed' });
      });

      req.end();
    });
  }
}

async function main() {
  const plugin = new HLDStatusLight();

  console.log('Getting plugin description...');
  const description = await plugin.describe();
  console.log('Plugin Description:', JSON.stringify(description, null, 2));

  console.log('\nSetting status to yellow (运行中)...');
  const result1 = await plugin.setStatus('yellow');
  console.log('Result:', result1);

  await new Promise(resolve => setTimeout(resolve, 2000));

  console.log('\nSetting status to green (完成)...');
  const result2 = await plugin.setStatus('green');
  console.log('Result:', result2);
}

main().catch(console.error);