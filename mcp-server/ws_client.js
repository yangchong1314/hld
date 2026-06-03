const WebSocket = require('ws');
const { loadSharedConfig, getWebSocketUrl } = require('./config.js');

const VALID_STATUSES = ['red', 'yellow', 'green', 'off'];

function getWsUrl() {
  const { port } = loadSharedConfig();
  return getWebSocketUrl(port);
}

function send_status(status, timeout_ms = 3000) {
  if (!VALID_STATUSES.includes(status)) {
    return Promise.resolve({
      error: `Invalid status: ${status}. Must be one of: red, yellow, green, off`,
    });
  }

  const wsUrl = getWsUrl();

  return new Promise((resolve) => {
    const ws = new WebSocket(wsUrl);
    const timer = setTimeout(() => {
      ws.terminate();
      resolve({
        error: `WebSocket connection timeout (${wsUrl}). Ensure AI指示器 is running.`,
      });
    }, timeout_ms);

    ws.on('open', () => {
      ws.send(JSON.stringify({ status }));
      clearTimeout(timer);
      ws.close();
      resolve({ result: { success: true, message: `Status updated to ${status}` } });
    });

    ws.on('error', () => {
      clearTimeout(timer);
      resolve({
        error: `Not connected to WebSocket server (${wsUrl}). Ensure AI指示器 is running.`,
      });
    });
  });
}

module.exports = { send_status, VALID_STATUSES, getWsUrl };
