const { app, BrowserWindow, Tray, Menu, screen, ipcMain, clipboard, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const { WebSocketServer } = require('ws');
const { normalizePort, DEFAULT_PORT } = require('../mcp-server/config.js');
const { setAutoStart } = require('./auto_start.js');
const { appendLog, initDebugLog, getLogPath } = require('./debug_log.js');

// 打包版 Windows：GPU 与多窗/透明窗组合易触发渲染进程崩溃
if (app.isPackaged && process.platform === 'win32') {
  app.disableHardwareAcceleration();
}

let mainWindow = null;
let settingsLayoutActive = false;
/** 进入设置前指示器位置，关闭设置后恢复 */
let indicatorRestoreState = null;
let tray = null;
let wsServer = null;
let isQuitting = false;

// 开发版与安装版分离配置，避免互相覆盖
if (!app.isPackaged) {
  app.setPath('userData', path.join(app.getPath('appData'), 'hld-dev'));
}

const configPath = path.join(app.getPath('userData'), 'config.json');

const normalizeDisplayMode = (value) => (value === 'classic' ? 'classic' : 'pixel');

const DEV_DEFAULT_PORT = 8188;

const getPreloadPath = () => path.join(__dirname, 'preload.js');

const windowWebPreferences = {
  preload: getPreloadPath(),
  sandbox: false,
};

const defaultConfig = () => ({
  x: null,
  y: null,
  autoStart: false,
  port: app.isPackaged ? DEFAULT_PORT : DEV_DEFAULT_PORT,
  displayMode: 'pixel',
});

const getWindowModeForWebContents = () => (settingsLayoutActive ? 'settings' : 'indicator');

const loadConfig = () => {
  try {
    if (fs.existsSync(configPath)) {
      const raw = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      return {
        ...defaultConfig(),
        ...raw,
        port: normalizePort(raw.port),
        displayMode: normalizeDisplayMode(raw.displayMode),
      };
    }
  } catch (error) {
    console.error('Failed to load config:', error);
  }
  return defaultConfig();
};

const saveConfig = (config) => {
  try {
    const prev = loadConfig();
    const merged = {
      ...prev,
      ...config,
      port: normalizePort(config.port ?? prev.port),
      displayMode: normalizeDisplayMode(config.displayMode ?? prev.displayMode),
    };
    fs.writeFileSync(configPath, JSON.stringify(merged, null, 2));
    return merged;
  } catch (error) {
    console.error('Failed to save config:', error);
    return null;
  }
};

const getHldRoot = () => {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'app.asar.unpacked');
  }
  return path.join(__dirname, '..');
};

const getMcpStdioPath = () => path.join(getHldRoot(), 'mcp-server', 'mcp_stdio.cjs');

const getMcpUsageTemplatePath = () => {
  const candidates = [
    path.join(getHldRoot(), 'MCP_USAGE.md'),
    path.join(__dirname, '..', 'MCP_USAGE.md'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return p;
    }
  }
  return null;
};

const buildMcpSetupMarkdown = () => {
  const config = loadConfig();
  const templatePath = getMcpUsageTemplatePath();
  let template = '# AI 指示器配置\n\n模板文件未找到，请从安装目录复制 MCP_USAGE.md。\n';
  if (templatePath) {
    template = fs.readFileSync(templatePath, 'utf-8');
  }
  const hldRoot = getHldRoot().replace(/\\/g, '/');
  const mcpStdio = getMcpStdioPath().replace(/\\/g, '/');
  const cfgPath = configPath.replace(/\\/g, '/');
  return template
    .replace(/\{\{WS_PORT\}\}/g, String(config.port))
    .replace(/\{\{HLD_ROOT\}\}/g, hldRoot)
    .replace(/\{\{MCP_STDIO_PATH\}\}/g, mcpStdio)
    .replace(/\{\{CONFIG_PATH\}\}/g, cfgPath);
};

const getDefaultPosition = () => {
  const { width } = screen.getPrimaryDisplay().workAreaSize;
  return {
    x: Math.floor((width - 80) / 2),
    y: 20,
  };
};

const WINDOW_SIZES = {
  indicator_pixel: { width: 150, height: 150 },
  indicator_classic: { width: 80, height: 150 },
};

const SETTINGS_WINDOW_SIZE = { width: 360, height: 520 };
const WINDOW_SWAP_DELAY_MS = 400;

const TRANSPARENT_BG = '#00000000';
const OPAQUE_BG = '#111827';

const fitBoundsToWorkArea = (bounds) => {
  const display = screen.getDisplayMatching(bounds);
  const wa = display.workArea;
  let { x, y, width, height } = bounds;
  width = Math.min(width, wa.width);
  height = Math.min(height, wa.height);
  if (x + width > wa.x + wa.width) {
    x = wa.x + wa.width - width;
  }
  if (y + height > wa.y + wa.height) {
    y = wa.y + wa.height - height;
  }
  if (x < wa.x) {
    x = wa.x;
  }
  if (y < wa.y) {
    y = wa.y;
  }
  return { x, y, width, height };
};

const getIndicatorSize = (displayMode) =>
  displayMode === 'classic' ? WINDOW_SIZES.indicator_classic : WINDOW_SIZES.indicator_pixel;

const applyIndicatorWindowSize = (displayMode = 'pixel') => {
  if (!mainWindow || mainWindow.isDestroyed() || settingsLayoutActive) {
    return;
  }
  const size = getIndicatorSize(normalizeDisplayMode(displayMode));
  mainWindow.setResizable(true);
  mainWindow.setSize(size.width, size.height);
  mainWindow.setResizable(false);
};

const getPackagedIndexHtmlPath = () => path.join(__dirname, '../build/index.html');

const getTrayIconPath = () => {
  const candidates = [
    path.join(__dirname, 'icon.ico'),
    path.join(__dirname, '../resources/icon.ico'),
    path.join(__dirname, '../build/favicon.ico'),
    path.join(process.resourcesPath, 'icon.ico'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[1];
};

const loadIndexPage = (win) => {
  if (app.isPackaged) {
    const indexPath = getPackagedIndexHtmlPath();
    if (!fs.existsSync(indexPath)) {
      console.error('[hld] build/index.html not found:', indexPath);
    }
    return win.loadFile(indexPath);
  }
  return win.loadURL('http://127.0.0.1:3000');
};

const delay = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

const getSettingsHtmlPath = () => {
  if (app.isPackaged) {
    return path.join(__dirname, '../build/settings.html');
  }
  return path.join(__dirname, 'settings.html');
};

const loadSettingsHtmlPage = (win) => {
  const settingsPath = getSettingsHtmlPath();
  appendLog('main', 'loadSettingsHtmlPage', {
    settingsPath,
    exists: fs.existsSync(settingsPath),
    packaged: app.isPackaged,
  });
  return win.loadFile(settingsPath);
};

const hideToTray = () => {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }
  if (settingsLayoutActive) {
    mainWindow.hide();
    return;
  }
  mainWindow.setSkipTaskbar(true);
  mainWindow.hide();
};

const attachIndicatorWindowHandlers = (win) => {
  win.on('close', (event) => {
    if (isQuitting) {
      return;
    }
    event.preventDefault();
    hideToTray();
  });

  win.on('moved', () => {
    if (settingsLayoutActive) {
      return;
    }
    const pos = win.getPosition();
    const current = loadConfig();
    saveConfig({ ...current, x: pos[0], y: pos[1] });
  });

  win.webContents.on('did-finish-load', () => {
    if (!win.isDestroyed()) {
      win.webContents.send('app-config', loadConfig());
    }
  });

  win.webContents.on('render-process-gone', (_event, details) => {
    appendLog('main', 'indicator render-process-gone', details);
  });
};

const attachSettingsWindowHandlers = (win) => {
  win.on('close', (event) => {
    if (isQuitting) {
      return;
    }
    event.preventDefault();
    exitSettingsMode().catch((err) => {
      appendLog('main', 'exitSettingsMode from close failed', { error: String(err) });
    });
  });

  win.webContents.on('did-finish-load', () => {
    if (!win.isDestroyed()) {
      win.webContents.send('app-config', loadConfig());
    }
  });

  win.webContents.on('render-process-gone', (_event, details) => {
    appendLog('main', 'settings render-process-gone', details);
    settingsLayoutActive = false;
    indicatorRestoreState = null;
    destroyMainWindow();
    createIndicatorWindow().catch((err) => {
      appendLog('main', 'recreate indicator after settings crash failed', { error: String(err) });
    });
  });
};

const destroyMainWindow = () => {
  if (!mainWindow || mainWindow.isDestroyed()) {
    mainWindow = null;
    return;
  }
  mainWindow.removeAllListeners('close');
  mainWindow.removeAllListeners('moved');
  mainWindow.webContents.removeAllListeners('did-finish-load');
  mainWindow.webContents.removeAllListeners('render-process-gone');
  mainWindow.destroy();
  mainWindow = null;
};

const ensureIndicatorWindow = async () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    return;
  }
  await createIndicatorWindow();
};

const createIndicatorWindow = async (restore) => {
  const config = loadConfig();
  const size = getIndicatorSize(config.displayMode);
  const defaultPos = getDefaultPosition();
  const x = restore?.x ?? (config.x !== null ? config.x : defaultPos.x);
  const y = restore?.y ?? (config.y !== null ? config.y : defaultPos.y);

  mainWindow = new BrowserWindow({
    width: size.width,
    height: size.height,
    x,
    y,
    frame: false,
    transparent: true,
    backgroundColor: TRANSPARENT_BG,
    alwaysOnTop: true,
    resizable: false,
    skipTaskbar: true,
    icon: getTrayIconPath(),
    webPreferences: windowWebPreferences,
  });

  attachIndicatorWindowHandlers(mainWindow);
  await loadIndexPage(mainWindow);
  if (!mainWindow.isDestroyed()) {
    mainWindow.webContents.send('app-config', config);
  }
  appendLog('main', 'indicator window created', { x, y, ...size, displayMode: config.displayMode });
};

const createSettingsWindow = async (anchorBounds) => {
  const wa = screen.getPrimaryDisplay().workArea;
  const { width, height } = SETTINGS_WINDOW_SIZE;
  const bounds = fitBoundsToWorkArea({
    x: anchorBounds?.x ?? Math.round(wa.x + (wa.width - width) / 2),
    y: anchorBounds?.y ?? Math.round(wa.y + (wa.height - height) / 2),
    width,
    height,
  });

  mainWindow = new BrowserWindow({
    width: bounds.width,
    height: bounds.height,
    x: bounds.x,
    y: bounds.y,
    frame: true,
    transparent: false,
    title: 'AI指示器 - 设置',
    backgroundColor: OPAQUE_BG,
    autoHideMenuBar: true,
    alwaysOnTop: false,
    resizable: true,
    minimizable: true,
    maximizable: false,
    skipTaskbar: false,
    show: false,
    icon: getTrayIconPath(),
    webPreferences: {
      ...windowWebPreferences,
      backgroundThrottling: false,
    },
  });

  attachSettingsWindowHandlers(mainWindow);

  const showWhenReady = () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
  };
  mainWindow.once('ready-to-show', showWhenReady);

  await loadSettingsHtmlPage(mainWindow);

  if (!mainWindow.isDestroyed()) {
    appendLog('main', 'settings window created', bounds);
  }
};

/** 单窗切换：销毁透明指示器 → 延迟 → 原生 settings.html 不透明窗（避免 React 合并页崩溃） */
const enterSettingsMode = async () => {
  appendLog('main', 'enterSettingsMode', { active: settingsLayoutActive });

  if (settingsLayoutActive) {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
    return;
  }

  let anchorBounds = null;
  let wasVisible = true;

  if (mainWindow && !mainWindow.isDestroyed()) {
    anchorBounds = mainWindow.getBounds();
    wasVisible = mainWindow.isVisible();
    destroyMainWindow();
  } else {
    await createIndicatorWindow();
    anchorBounds = mainWindow.getBounds();
    wasVisible = mainWindow.isVisible();
    destroyMainWindow();
  }

  await delay(WINDOW_SWAP_DELAY_MS);

  indicatorRestoreState = {
    x: anchorBounds.x,
    y: anchorBounds.y,
    wasVisible,
  };

  settingsLayoutActive = true;
  try {
    await createSettingsWindow(anchorBounds);
    appendLog('main', 'enterSettingsMode ready');
  } catch (err) {
    settingsLayoutActive = false;
    indicatorRestoreState = null;
    appendLog('main', 'enterSettingsMode failed', { error: String(err), stack: err?.stack });
    await delay(WINDOW_SWAP_DELAY_MS);
    await createIndicatorWindow();
  }
};

const exitSettingsMode = async () => {
  appendLog('main', 'exitSettingsMode', { active: settingsLayoutActive });

  if (!settingsLayoutActive) {
    return;
  }

  let restore = indicatorRestoreState;
  if (mainWindow && !mainWindow.isDestroyed()) {
    const bounds = mainWindow.getBounds();
    restore = {
      x: bounds.x,
      y: bounds.y,
      wasVisible: restore?.wasVisible ?? true,
    };
  }

  indicatorRestoreState = null;
  settingsLayoutActive = false;
  destroyMainWindow();

  await delay(WINDOW_SWAP_DELAY_MS);

  try {
    await createIndicatorWindow(restore ?? undefined);
    if (restore?.wasVisible !== false && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
    appendLog('main', 'exitSettingsMode done', { restore });
  } catch (err) {
    appendLog('main', 'exitSettingsMode failed', { error: String(err) });
  }
};

const broadcastAppConfig = (config) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('app-config', config);
  }
};

const closeWebSocketServer = () =>
  new Promise((resolve) => {
    if (!wsServer) {
      resolve();
      return;
    }
    wsServer.close(() => {
      wsServer = null;
      resolve();
    });
  });

const attachWebSocketHandlers = (server) => {
  server.on('connection', (ws) => {
    console.log('Client connected');

    ws.on('message', (message) => {
      try {
        const data = JSON.parse(message);
        if (mainWindow && !mainWindow.isDestroyed()) {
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
};

const createWebSocketServer = (port) =>
  new Promise((resolve, reject) => {
    if (wsServer) {
      resolve(normalizePort(port));
      return;
    }

    const listenPort = normalizePort(port);
    const server = new WebSocketServer({ port: listenPort });

    const fail = (error) => {
      try {
        server.close();
      } catch {
        // ignore
      }
      wsServer = null;
      reject(error);
    };

    server.once('error', fail);
    server.once('listening', () => {
      server.off('error', fail);
      wsServer = server;
      attachWebSocketHandlers(server);
      console.log(`WebSocket server running on ws://localhost:${listenPort}`);
      resolve(listenPort);
    });
  });

const startWebSocketServer = async (preferredPort) => {
  let port = normalizePort(preferredPort);
  const maxAttempts = app.isPackaged ? 1 : 8;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const actualPort = await createWebSocketServer(port);
      if (actualPort !== normalizePort(preferredPort)) {
        console.warn(
          `[hld] 端口 ${preferredPort} 已被占用，已改用 ${actualPort}（${app.isPackaged ? '请在设置中确认' : '已写入 hld-dev 配置'}）`
        );
        if (!app.isPackaged) {
          saveConfig({ ...loadConfig(), port: actualPort });
        }
      }
      return actualPort;
    } catch (error) {
      if (error.code === 'EADDRINUSE' && attempt < maxAttempts - 1) {
        await closeWebSocketServer();
        port += 1;
        continue;
      }
      console.error('[hld] WebSocket 启动失败:', error.message);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('ws-server-error', {
          message: error.message,
          port,
        });
      }
      throw error;
    }
  }
  return port;
};

const restartWebSocketServer = async (port) => {
  await closeWebSocketServer();
  return startWebSocketServer(port);
};

const createWindow = () => {
  createIndicatorWindow().catch((err) => {
    console.error('[hld] Failed to create indicator window:', err);
    appendLog('main', 'createWindow failed', { error: String(err) });
  });
};

const buildTrayMenu = () =>
  Menu.buildFromTemplate([
    {
      label: '显示指示器',
      click: () => showMainWindow(),
    },
    {
      label: '设置',
      click: () => enterSettingsMode(),
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => quitApplication(),
    },
  ]);

const createTray = () => {
  if (tray) {
    return;
  }

  const iconPath = getTrayIconPath();
  let icon = nativeImage.createFromPath(iconPath);
  if (icon.isEmpty()) {
    console.error('[hld] Tray icon not found:', iconPath);
    icon = nativeImage.createEmpty();
  } else if (process.platform === 'win32') {
    icon = icon.resize({ width: 16, height: 16 });
  }

  tray = new Tray(icon);
  tray.setToolTip('AI指示器');
  tray.setContextMenu(buildTrayMenu());
  tray.on('double-click', () => showMainWindow());
};

const destroyTray = () => {
  if (tray) {
    tray.destroy();
    tray = null;
  }
};

ipcMain.on('hld-get-window-mode', (event) => {
  event.returnValue = getWindowModeForWebContents(event.sender);
});

ipcMain.on('hld-debug-log', (_event, payload) => {
  const scope = payload?.scope || 'renderer';
  const message = payload?.message || '(empty)';
  appendLog(scope, message, payload?.extra);
});

ipcMain.handle('get-settings-layout-active', () => settingsLayoutActive);

ipcMain.handle('get-debug-log-path', () => getLogPath());

ipcMain.handle('get-app-config', () => {
  const config = loadConfig();
  return {
    ...config,
    configPath,
    hldRoot: getHldRoot(),
    mcpStdioPath: getMcpStdioPath(),
    debugLogPath: getLogPath(),
  };
});

ipcMain.handle('set-app-config', async (_event, partial) => {
  const prev = loadConfig();
  const next = saveConfig(partial);
  if (!next) {
    return { ok: false, error: '保存配置失败' };
  }

  if (partial.autoStart !== undefined) {
    await setAutoStart(app, partial.autoStart);
  }

  if (partial.port !== undefined && partial.port !== prev.port) {
    try {
      await restartWebSocketServer(next.port);
    } catch (error) {
      return { ok: false, error: `端口 ${next.port} 启动失败：${error.message}` };
    }
  }

  if (partial.displayMode !== undefined && partial.displayMode !== prev.displayMode) {
    if (!settingsLayoutActive) {
      applyIndicatorWindowSize(next.displayMode);
    }
  }

  broadcastAppConfig(next);
  return { ok: true, config: next };
});

ipcMain.handle('get-mcp-setup-markdown', () => buildMcpSetupMarkdown());

ipcMain.handle('copy-to-clipboard', (_event, text) => {
  clipboard.writeText(text);
  return true;
});

ipcMain.on('enter-settings-mode', () => {
  enterSettingsMode().catch((err) => {
    appendLog('main', 'enterSettingsMode unhandled', { error: String(err) });
  });
});

ipcMain.on('exit-settings-mode', () => {
  exitSettingsMode().catch((err) => {
    appendLog('main', 'exitSettingsMode unhandled', { error: String(err) });
  });
});

ipcMain.on('open-settings-window', () => {
  enterSettingsMode().catch((err) => {
    appendLog('main', 'enterSettingsMode unhandled', { error: String(err) });
  });
});

ipcMain.on('close-settings-window', () => {
  exitSettingsMode().catch((err) => {
    appendLog('main', 'exitSettingsMode unhandled', { error: String(err) });
  });
});

ipcMain.on('minimize-to-tray', () => {
  hideToTray();
});

const quitApplication = () => {
  if (isQuitting) {
    return;
  }
  isQuitting = true;

  destroyTray();

  if (settingsLayoutActive) {
    settingsLayoutActive = false;
  }

  destroyMainWindow();

  closeWebSocketServer().finally(() => {
    app.exit(0);
  });
};

ipcMain.on('quit-app', quitApplication);

app.on('before-quit', () => {
  isQuitting = true;
  destroyTray();
});

const showMainWindow = () => {
  if (settingsLayoutActive) {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }
      mainWindow.show();
      mainWindow.focus();
      appendLog('main', 'showMainWindow combined');
    }
    return;
  }

  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  const config = loadConfig();
  const size = getIndicatorSize(config.displayMode);
  const bounds = fitBoundsToWorkArea({
    ...mainWindow.getBounds(),
    width: size.width,
    height: size.height,
  });
  mainWindow.setResizable(true);
  mainWindow.setBounds(bounds);
  mainWindow.setResizable(false);
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.setSkipTaskbar(true);
  mainWindow.show();
  mainWindow.focus();
  appendLog('main', 'showMainWindow indicator', { bounds });
};

const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  console.log(
    '[hld] 已有 AI指示器 实例在运行。本进程退出；如需开发请先结束旧进程，或执行 npm run dev:electron'
  );
  app.quit();
} else {
  app.on('second-instance', () => {
    showMainWindow();
  });

  app.whenReady().then(async () => {
    initDebugLog(app);
    appendLog('main', 'app.whenReady');

    const config = loadConfig();
    createTray();
    createWindow();
    try {
      await startWebSocketServer(config.port);
    } catch {
      // 错误已在 startWebSocketServer 中记录
    }

    if (config.autoStart && process.platform === 'win32' && app.isPackaged) {
      await setAutoStart(app, true);
    }

    app.on('activate', () => {
      showMainWindow();
    });
  });
}

app.on('window-all-closed', (event) => {
  event.preventDefault();
});

app.on('quit', async () => {
  destroyTray();
  await closeWebSocketServer();
});
