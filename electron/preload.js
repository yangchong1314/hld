const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('hld', {
  log: (message, extra, scope = 'renderer') => {
    ipcRenderer.send('hld-debug-log', { scope, message, extra });
  },
  getAppConfig: () => ipcRenderer.invoke('get-app-config'),
  setAppConfig: (partial) => ipcRenderer.invoke('set-app-config', partial),
  getMcpSetupMarkdown: () => ipcRenderer.invoke('get-mcp-setup-markdown'),
  copyToClipboard: (text) => ipcRenderer.invoke('copy-to-clipboard', text),
  getDebugLogPath: () => ipcRenderer.invoke('get-debug-log-path'),
  isSettingsLayoutActive: () => ipcRenderer.invoke('get-settings-layout-active'),
  enterSettings: () => ipcRenderer.send('enter-settings-mode'),
  exitSettings: () => ipcRenderer.send('exit-settings-mode'),
  minimizeToTray: () => ipcRenderer.send('minimize-to-tray'),
  quitApp: () => ipcRenderer.send('quit-app'),
  notifyReady: () => ipcRenderer.send('settings-content-ready'),
  on: (channel, handler) => {
    ipcRenderer.on(channel, handler);
  },
  removeListener: (channel, handler) => {
    ipcRenderer.removeListener(channel, handler);
  },
  send: (channel, ...args) => {
    ipcRenderer.send(channel, ...args);
  },
  invoke: (channel, ...args) => ipcRenderer.invoke(channel, ...args),
});
