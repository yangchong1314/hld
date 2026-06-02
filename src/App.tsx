import { useState, useEffect, useCallback } from 'react';
import TrafficLight from './components/TrafficLight';
import './App.css';

type Status = 'red' | 'yellow' | 'green' | 'off';

interface StatusMessage {
  status: Status;
}

function App() {
  const [status, setStatus] = useState<Status>('off');
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'disconnected'>('disconnected');
  const [showMenu, setShowMenu] = useState(false);
  const [autoStartEnabled, setAutoStartEnabled] = useState(false);

  const handleStatusUpdate = useCallback((event: unknown, message: unknown) => {
    const msg = message as StatusMessage;
    setStatus(msg.status);
  }, []);

  useEffect(() => {
    const { ipcRenderer } = (window as unknown as { require: (module: string) => { ipcRenderer: { on: (channel: string, handler: (event: unknown, ...args: unknown[]) => void) => void; removeListener: (channel: string, handler: (event: unknown, ...args: unknown[]) => void) => void; send: (channel: string, ...args: unknown[]) => void } } }).require('electron');

    ipcRenderer.on('status-update', handleStatusUpdate);
    ipcRenderer.on('auto-start-status', (event: unknown, enabled: unknown) => {
      setAutoStartEnabled(enabled as boolean);
    });

    ipcRenderer.send('get-auto-start');

    return () => {
      ipcRenderer.removeListener('status-update', handleStatusUpdate);
    };
  }, [handleStatusUpdate]);

  useEffect(() => {
    const ws = new WebSocket('ws://localhost:8187');

    ws.onopen = () => {
      setConnectionStatus('connected');
    };

    ws.onclose = () => {
      setConnectionStatus('disconnected');
    };

    return () => {
      ws.close();
    };
  }, []);

  const toggleAutoStart = () => {
    const newState = !autoStartEnabled;
    setAutoStartEnabled(newState);
    const { ipcRenderer } = (window as unknown as { require: (module: string) => { ipcRenderer: { send: (channel: string, ...args: unknown[]) => void } } }).require('electron');
    ipcRenderer.send('set-auto-start', newState);
  };

  const quitApp = () => {
    const { ipcRenderer } = (window as unknown as { require: (module: string) => { ipcRenderer: { send: (channel: string, ...args: unknown[]) => void } } }).require('electron');
    ipcRenderer.send('quit-app');
  };

  return (
    <div className="app">
      <div className="menu-toggle" onClick={(e) => { e.stopPropagation(); setShowMenu(!showMenu); }}>
        ⋮
      </div>

      {showMenu && (
        <div className="menu" onClick={(e) => e.stopPropagation()}>
          <div className="menu-item" onClick={toggleAutoStart}>
            <input type="checkbox" checked={autoStartEnabled} readOnly />
            <span>开机自启动</span>
          </div>
          <div className="menu-item" onClick={quitApp}>
            <span>退出</span>
          </div>
        </div>
      )}

      <TrafficLight status={status} />

      {connectionStatus === 'disconnected' && (
        <div className="connection-status">未连接</div>
      )}
    </div>
  );
}

export default App;