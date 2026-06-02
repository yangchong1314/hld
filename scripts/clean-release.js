const fs = require('fs');
const path = require('path');

const releaseDir = path.join(__dirname, '..', 'release');

function sleepSync(ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    // busy wait
  }
}

function removeWithRetry(target, attempts = 5) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      fs.rmSync(target, { recursive: true, force: true });
      return;
    } catch (error) {
      if (attempt === attempts) {
        console.error(
          [
            '无法清理 release 目录，通常是因为打包后的应用仍在运行，或 IDE 占用了 app.asar。',
            '请先关闭 release/win-unpacked 下的应用，并在 Cursor 中关闭 dist/release 相关文件标签页后重试。',
            error.message,
          ].join('\n')
        );
        process.exit(1);
      }
      sleepSync(500 * attempt);
    }
  }
}

if (fs.existsSync(releaseDir)) {
  removeWithRetry(releaseDir);
}
