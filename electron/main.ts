import { app, BrowserWindow, screen } from 'electron';
import * as path from 'path';
import { WebSocketServer, WebSocket } from 'ws';

let mainWindow: BrowserWindow | null = null;
let wsServer: WebSocketServer | null = null;

const createWindow = () => {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  
  mainWindow = new BrowserWindow({
    width: 120,
    height: 120,
    x: width - 140,
    y: height - 140,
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

  mainWindow.loadURL('http://localhost:3000');

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
};

const createWebSocketServer = () => {
  wsServer = new WebSocketServer({ port: 8080 });

  wsServer.on('connection', (ws: WebSocket) => {
    console.log('Client connected');

    ws.on('message', (message: string) => {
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

  console.log('WebSocket server running on ws://localhost:8080');
};

app.whenReady().then(() => {
  createWindow();
  createWebSocketServer();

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