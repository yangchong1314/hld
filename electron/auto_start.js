const path = require('path');
const fs = require('fs');

const RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';

let regeditModule = null;

const getRegedit = (app) => {
  if (!regeditModule) {
    regeditModule = require('regedit');
    if (app.isPackaged) {
      const vbsDir = path.join(
        process.resourcesPath,
        'app.asar.unpacked',
        'node_modules',
        'regedit',
        'vbs'
      );
      if (fs.existsSync(vbsDir)) {
        regeditModule.setExternalVBSLocation(vbsDir);
      }
    }
  }
  return regeditModule;
};

/**
 * Windows 开机自启动（HKCU Run）
 * regedit v5 须使用 arch API，且 deleteValue 参数为「键\\值」完整路径
 */
const setAutoStart = (app, enabled) => {
  if (process.platform !== 'win32') {
    return Promise.resolve();
  }

  const regedit = getRegedit(app);
  const valueName = app.getName();
  const exePath = process.execPath;

  return new Promise((resolve) => {
    if (enabled) {
      regedit.arch.putValue(
        {
          [RUN_KEY]: {
            [valueName]: {
              value: `"${exePath}"`,
              type: 'REG_SZ',
            },
          },
        },
        (err) => {
          if (err) {
            console.error('Failed to set auto start:', err);
          }
          resolve();
        }
      );
      return;
    }

    const valuePath = `${RUN_KEY}\\${valueName}`;
    regedit.arch.deleteValue(valuePath, (err) => {
      if (err) {
        const msg = String(err.message || err);
        const benign =
          msg.includes('not find') ||
          msg.includes('cannot find') ||
          msg.includes('does not exist') ||
          msg.includes('找不到');
        if (!benign) {
          console.error('Failed to remove auto start:', err);
        }
      }
      resolve();
    });
  });
};

module.exports = { setAutoStart };
