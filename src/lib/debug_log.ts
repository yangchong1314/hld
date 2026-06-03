function sendDebugLog(scope: string, message: string, extra?: unknown) {
  try {
    window.hld?.log(message, extra, scope);
  } catch {
    // 非 Electron 或 preload 不可用
  }
  if (process.env.NODE_ENV !== 'production') {
    console.log(`[hld-debug][${scope}]`, message, extra ?? '');
  }
}

export { sendDebugLog };
