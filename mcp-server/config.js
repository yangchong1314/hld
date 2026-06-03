const fs = require('fs');
const path = require('path');
const os = require('os');

const DEFAULT_PORT = 8187;

function getConfigSearchPaths() {
  const appdata =
    process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  const paths = [
    process.env.HLD_CONFIG_PATH,
    path.join(appdata, 'hld', 'config.json'),
    path.join(appdata, 'AI指示器', 'config.json'),
  ].filter(Boolean);
  return [...new Set(paths)];
}

function loadSharedConfig() {
  for (const configPath of getConfigSearchPaths()) {
    try {
      if (fs.existsSync(configPath)) {
        const raw = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
        const port = normalizePort(raw.port);
        return {
          ...raw,
          port,
          configPath,
        };
      }
    } catch (error) {
      console.error('[hld] Failed to read config:', configPath, error);
    }
  }
  return { port: DEFAULT_PORT, configPath: null };
}

function getWebSocketUrl(port) {
  return `ws://localhost:${normalizePort(port)}`;
}

function normalizePort(value) {
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    return DEFAULT_PORT;
  }
  return port;
}

module.exports = {
  DEFAULT_PORT,
  getConfigSearchPaths,
  loadSharedConfig,
  getWebSocketUrl,
  normalizePort,
};
