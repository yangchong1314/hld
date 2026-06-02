const WebSocket = require('ws');

const ws = new WebSocket('ws://localhost:8080');

ws.on('open', () => {
  console.log('Connected to WebSocket server');
  
  const statuses = ['red', 'yellow', 'green', 'off'];
  let index = 0;
  
  setInterval(() => {
    const status = statuses[index % statuses.length];
    ws.send(JSON.stringify({ status }));
    console.log(`Sent status: ${status}`);
    index++;
  }, 2000);
});

ws.on('close', () => {
  console.log('Disconnected from WebSocket server');
});

ws.on('error', (error) => {
  console.error('WebSocket error:', error);
});