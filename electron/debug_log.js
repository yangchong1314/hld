const fs = require('fs');
const path = require('path');

let logPath = null;

const formatExtra = (extra) => {
  if (extra === undefined) {
    return '';
  }
  try {
    return ` ${JSON.stringify(extra)}`;
  } catch {
    return ` ${String(extra)}`;
  }
};

const ensureLogPath = (userDataDir) => {
  if (logPath) {
    return logPath;
  }
  const dir = userDataDir || path.join(process.env.APPDATA || '', 'hld');
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch {
    // ignore
  }
  logPath = path.join(dir, 'hld-debug.log');
  return logPath;
};

const appendLog = (scope, message, extra, userDataDir) => {
  const file = ensureLogPath(userDataDir);
  const line = `[${new Date().toISOString()}] [${scope}] ${message}${formatExtra(extra)}\n`;
  try {
    fs.appendFileSync(file, line, 'utf8');
  } catch (error) {
    console.error('[hld-debug-log] write failed:', error.message);
  }
};

const initDebugLog = (app) => {
  const userData = app.getPath('userData');
  ensureLogPath(userData);
  appendLog('main', 'debug log initialized', {
    logPath,
    userData,
    packaged: app.isPackaged,
    version: app.getVersion(),
    electron: process.versions.electron,
    platform: process.platform,
    execPath: process.execPath,
  }, userData);
  return logPath;
};

const getLogPath = () => logPath;

module.exports = { appendLog, initDebugLog, getLogPath };
