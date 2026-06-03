import { useState, useEffect, useCallback } from 'react';
import TrafficLight from './components/TrafficLight';
import type { Status, DisplayMode } from './lib/status';
import { DEFAULT_DISPLAY_MODE } from './lib/status';
import type { AppConfig } from './lib/hld_api';
import { getHldApi } from './lib/hld_api';
import './App.css';

interface StatusMessage {
  status: Status;
}

function applyAppConfig(cfg: AppConfig, setWsPort: (p: number) => void, setDisplayMode: (m: DisplayMode) => void) {
  setWsPort(cfg.port);
  if (cfg.displayMode) {
    setDisplayMode(cfg.displayMode === 'classic' ? 'classic' : 'pixel');
  }
}

function IndicatorApp() {
  const [status, setStatus] = useState<Status>('off');
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'disconnected'>('disconnected');
  const [showMenu, setShowMenu] = useState(false);
  const [wsPort, setWsPort] = useState(8187);
  const [displayMode, setDisplayMode] = useState<DisplayMode>(DEFAULT_DISPLAY_MODE);

  const handleStatusUpdate = useCallback((_event: unknown, message: unknown) => {
    const msg = message as StatusMessage;
    setStatus(msg.status);
  }, []);

  const handleAppConfig = useCallback((_event: unknown, config: unknown) => {
    applyAppConfig(config as AppConfig, setWsPort, setDisplayMode);
  }, []);

  useEffect(() => {
    const hld = getHldApi();
    if (!hld) {
      return undefined;
    }

    hld.getAppConfig().then((raw) => {
      applyAppConfig(raw, setWsPort, setDisplayMode);
    }).catch(() => {
      // 忽略，仍可通过 app-config 事件更新
    });
    hld.on('status-update', handleStatusUpdate);
    hld.on('app-config', handleAppConfig);

    return () => {
      hld.removeListener('status-update', handleStatusUpdate);
      hld.removeListener('app-config', handleAppConfig);
    };
  }, [handleStatusUpdate, handleAppConfig]);

  useEffect(() => {
    if (!showMenu) {
      return undefined;
    }
    const closeMenu = () => setShowMenu(false);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, [showMenu]);

  useEffect(() => {
    const ws = new WebSocket(`ws://localhost:${wsPort}`);
    ws.onopen = () => setConnectionStatus('connected');
    ws.onclose = () => setConnectionStatus('disconnected');
    return () => ws.close();
  }, [wsPort]);

  const openSettings = () => {
    setShowMenu(false);
    getHldApi()?.enterSettings();
  };

  const minimizeToTray = () => {
    setShowMenu(false);
    getHldApi()?.minimizeToTray();
  };

  return (
    <div className="app">
      <div
        className="menu-toggle"
        onClick={(e) => {
          e.stopPropagation();
          setShowMenu((v) => !v);
        }}
      >
        ⋮
      </div>

      {showMenu && (
        <div className="menu" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="menu-item" onClick={openSettings}>
            设置
          </button>
          <button type="button" className="menu-item" onClick={minimizeToTray}>
            最小化到托盘
          </button>
        </div>
      )}

      <TrafficLight status={status} displayMode={displayMode} />

      {connectionStatus === 'disconnected' && (
        <div className="connection-status">服务未就绪</div>
      )}
    </div>
  );
}

export default IndicatorApp;
