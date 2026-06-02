const { app, BrowserWindow, screen, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { WebSocketServer } = require('ws');

let mainWindow = null;
let wsServer = null;

const configPath = path.join(app.getPath('userData'), 'config.json');

const loadConfig = () => {
  try {
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    }
  } catch (error) {
    console.error('Failed to load config:', error);
  }
  return { x: null, y: null, autoStart: false };
};

const saveConfig = (config) => {
  try {
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
  } catch (error) {
    console.error('Failed to save config:', error);
  }
};

const getDefaultPosition = () => {
  const { width } = screen.getPrimaryDisplay().workAreaSize;
  return {
    x: Math.floor((width - 80) / 2),
    y: 20
  };
};

const createWindow = () => {
  const config = loadConfig();
  const defaultPos = getDefaultPosition();

  const x = config.x !== null ? config.x : defaultPos.x;
  const y = config.y !== null ? config.y : defaultPos.y;

  mainWindow = new BrowserWindow({
    width: 80,
    height: 150,
    x: x,
    y: y,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    skipTaskbar: true,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  if (app.isPackaged) {
    mainWindow.loadFile(path.join(__dirname, '../build/index.html'));
  } else {
    mainWindow.loadURL('http://localhost:3000');
  }

  mainWindow.on('close', (event) => {
    event.preventDefault();
    mainWindow.hide();
  });

  mainWindow.on('moved', () => {
    const pos = mainWindow.getPosition();
    const config = loadConfig();
    saveConfig({ ...config, x: pos[0], y: pos[1] });
  });

  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.send('config', config);
  });
};

const createWebSocketServer = () => {
  wsServer = new WebSocketServer({ port: 8187 });

  wsServer.on('connection', (ws) => {
    console.log('Client connected');

    ws.on('message', (message) => {
      try {
        const data = JSON.parse(message);
        if (mainWindow) {
          mainWindow.webContents.send('status-update', data);
        }
      } catch (error) {
        console.error('Invalid message format:', error);
      }
    });

    ws.on('close', () => {
      console.log('Client disconnected');
    });
  });

  console.log('WebSocket server running on ws://localhost:8187');
};

const setAutoStart = (enabled) => {
  if (process.platform === 'win32') {
    const regedit = require('regedit');
    const key = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
    const value = app.getName();
    const exePath = process.execPath;

    if (enabled) {
      regedit.putValue({
        [key]: {
          [value]: {
            value: `"${exePath}"`,
            type: 'REG_SZ'
          }
        }
      }, (err) => {
        if (err) console.error('Failed to set auto start:', err);
      });
    } else {
      regedit.deleteValue(key, value, (err) => {
        if (err) console.error('Failed to remove auto start:', err);
      });
    }
  }
};

ipcMain.on('set-auto-start', (event, enabled) => {
  const config = loadConfig();
  saveConfig({ ...config, autoStart: enabled });
  setAutoStart(enabled);
  event.reply('auto-start-status', enabled);
});

ipcMain.on('get-auto-start', (event) => {
  const config = loadConfig();
  event.reply('auto-start-status', config.autoStart);
});

ipcMain.on('quit-app', () => {
  app.quit();
});

app.whenReady().then(() => {
  createWindow();
  createWebSocketServer();

  const config = loadConfig();
  if (config.autoStart && process.platform === 'win32') {
    setAutoStart(true);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('quit', () => {
  if (wsServer) {
    wsServer.close();
  }
});