export interface AppConfig {
  port: number;
  displayMode: 'pixel' | 'classic';
  autoStart?: boolean;
  configPath?: string;
  debugLogPath?: string;
}

export interface HldApi {
  log: (message: string, extra?: unknown, scope?: string) => void;
  getAppConfig: () => Promise<AppConfig>;
  setAppConfig: (partial: Record<string, unknown>) => Promise<{ ok: boolean; error?: string; config?: AppConfig }>;
  getMcpSetupMarkdown: () => Promise<string>;
  copyToClipboard: (text: string) => Promise<boolean>;
  enterSettings: () => void;
  exitSettings: () => void;
  minimizeToTray: () => void;
  quitApp: () => void;
  invoke: (channel: string, ...args: unknown[]) => Promise<unknown>;
  isSettingsLayoutActive: () => Promise<boolean>;
  on: (channel: string, handler: (event: unknown, ...args: unknown[]) => void) => void;
  removeListener: (channel: string, handler: (event: unknown, ...args: unknown[]) => void) => void;
}

declare global {
  interface Window {
    hld?: HldApi;
  }
}

export function getHldApi(): HldApi | null {
  return window.hld ?? null;
}
