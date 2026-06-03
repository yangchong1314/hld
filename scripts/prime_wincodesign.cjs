#!/usr/bin/env node
/**
 * 预热 electron-builder 的 winCodeSign 缓存（仅 Windows 打包前需要）。
 * 详见 agivar app/scripts/prime_wincodesign.cjs
 */
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const https = require("node:https");
const { spawnSync } = require("node:child_process");
const { path7za } = require("7zip-bin");

const VERSION = "winCodeSign-2.6.0";
const ARCHIVE = `${VERSION}.7z`;
const BASE_URL =
  process.env.ELECTRON_BUILDER_BINARIES_MIRROR ||
  "https://github.com/electron-userland/electron-builder-binaries/releases/download/";
const URL = `${BASE_URL.replace(/\/?$/, "/")}${VERSION}/${ARCHIVE}`;

function cache_root() {
  if (process.env.ELECTRON_BUILDER_CACHE) return process.env.ELECTRON_BUILDER_CACHE;
  const base = process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
  return path.join(base, "electron-builder", "Cache");
}

function download(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    const req = https.get(url, { headers: { "User-Agent": "hld-build" } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        file.close();
        fs.rmSync(dest, { force: true });
        return download(res.headers.location, dest).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`下载失败 HTTP ${res.statusCode}: ${url}`));
      }
      res.pipe(file);
      file.on("finish", () => file.close(() => resolve()));
    });
    req.on("error", (e) => {
      file.close();
      fs.rmSync(dest, { force: true });
      reject(e);
    });
  });
}

async function main() {
  if (process.platform !== "win32") {
    console.log("[prime-wincodesign] 非 Windows，跳过");
    return;
  }
  const target = path.join(cache_root(), "winCodeSign", VERSION);
  const sentinel = path.join(target, "rcedit-x64.exe");
  if (fs.existsSync(sentinel)) {
    console.log(`[prime-wincodesign] 缓存已就绪，跳过：${target}`);
    return;
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });

  const tmp7z = path.join(cache_root(), "winCodeSign", `_prime_${ARCHIVE}`);
  console.log(`[prime-wincodesign] 下载 ${URL}`);
  await download(URL, tmp7z);

  console.log(`[prime-wincodesign] 解压（排除 darwin 符号链接）→ ${target}`);
  const r = spawnSync(path7za, ["x", "-bd", "-y", "-xr!darwin", tmp7z, `-o${target}`], {
    stdio: ["ignore", "ignore", "inherit"],
  });
  fs.rmSync(tmp7z, { force: true });
  if (r.status !== 0) {
    throw new Error(`7za 解压失败，退出码 ${r.status}`);
  }
  if (!fs.existsSync(sentinel)) {
    throw new Error(`解压后未找到 ${sentinel}`);
  }
  console.log("[prime-wincodesign] 完成");
}

main().catch((e) => {
  console.error("[prime-wincodesign] 出错：", e.message);
  process.exit(1);
});
