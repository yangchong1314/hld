export type Status = 'red' | 'yellow' | 'green' | 'off';
export type DisplayMode = 'pixel' | 'classic';

export const STATUS_LABEL: Record<Status, string> = {
  red: '停止',
  yellow: '运行中',
  green: '完成',
  off: '空闲',
};

/** 点亮时的透镜颜色 */
export const LENS_ACTIVE: Record<Status, string> = {
  red: '#ff3b3b',
  yellow: '#ffd93d',
  green: '#3dff6a',
  off: '#6b7280',
};

/** 点亮光晕 */
export const LENS_GLOW: Record<Status, string> = {
  red: '0 0 18px rgba(255, 59, 59, 0.85), inset 0 0 12px rgba(255, 120, 120, 0.4)',
  yellow: '0 0 18px rgba(255, 217, 61, 0.85), inset 0 0 12px rgba(255, 240, 150, 0.35)',
  green: '0 0 18px rgba(61, 255, 106, 0.85), inset 0 0 12px rgba(150, 255, 180, 0.35)',
  off: 'inset 0 2px 8px rgba(0, 0, 0, 0.45)',
};

/** 经典三灯：各灯位熄灭时的深色系（仿真实红绿灯未亮） */
export const CLASSIC_DIM: Record<'red' | 'yellow' | 'green', string> = {
  red: '#4a1218',
  yellow: '#3d3210',
  green: '#0f3320',
};

export const DEFAULT_DISPLAY_MODE: DisplayMode = 'pixel';

export function normalizeDisplayMode(value: unknown): DisplayMode {
  return value === 'classic' ? 'classic' : 'pixel';
}
