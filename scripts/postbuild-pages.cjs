/**
 * 构建后：注入指示器标记，复制原生设置页到 build/
 */
const fs = require('fs');
const path = require('path');

const indexPath = path.join(__dirname, '..', 'build', 'index.html');
const settingsSrc = path.join(__dirname, '..', 'electron', 'settings.html');
const settingsDest = path.join(__dirname, '..', 'build', 'settings.html');

if (!fs.existsSync(indexPath)) {
  console.error('[postbuild-pages] build/index.html 不存在，请先 npm run build');
  process.exit(1);
}

if (!fs.existsSync(settingsSrc)) {
  console.error('[postbuild-pages] electron/settings.html 不存在');
  process.exit(1);
}

let html = fs.readFileSync(indexPath, 'utf8');
const script = '<script>window.__HLD_WINDOW_MODE__="indicator";</script>';

if (html.includes('__HLD_WINDOW_MODE__')) {
  html = html.replace(/window\.__HLD_WINDOW_MODE__\s*=\s*"[^"]*"/, 'window.__HLD_WINDOW_MODE__="indicator"');
} else {
  html = html.replace('<head>', `<head>${script}`);
}

fs.writeFileSync(indexPath, html);
fs.copyFileSync(settingsSrc, settingsDest);

console.log('[postbuild-pages] 已更新 build/index.html，已复制 build/settings.html');
