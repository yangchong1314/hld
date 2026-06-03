#!/usr/bin/env node
/**
 * 从 resources/icon.png 生成 Win/mac 安装包图标及 public 目录下的 favicon/logo。
 */
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.join(__dirname, "..");
const source = path.join(root, "resources", "icon.png");
const public_dir = path.join(root, "public");

if (!fs.existsSync(source)) {
  console.error("[generate-icons] 缺少 resources/icon.png");
  process.exit(1);
}

function run_npx(args) {
  const r = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", args, {
    stdio: "inherit",
    cwd: root,
    shell: true,
  });
  if (r.status !== 0) {
    throw new Error(`命令失败: npx ${args.join(" ")}`);
  }
}

async function main() {
  const sharp = require("sharp");
  const square_png = await sharp(source)
    .resize(512, 512, { fit: "cover", position: "centre" })
    .png()
    .toBuffer();

  // ico（Windows 安装包 + favicon）
  const png_to_ico = require("png-to-ico");
  const ico_buf = await png_to_ico(square_png);
  fs.writeFileSync(path.join(root, "resources", "icon.ico"), ico_buf);
  fs.writeFileSync(path.join(public_dir, "favicon.ico"), ico_buf);
  fs.writeFileSync(path.join(root, "electron", "icon.ico"), ico_buf);

  // icns（macOS 安装包）
  const png2icons = require("png2icons");
  const icns_buf = png2icons.createICNS(square_png, png2icons.BILINEAR, 0);
  if (!icns_buf) {
    throw new Error("生成 icon.icns 失败");
  }
  fs.writeFileSync(path.join(root, "resources", "icon.icns"), icns_buf);

  // 同步一份标准尺寸 master 图
  fs.writeFileSync(path.join(root, "resources", "icon.png"), square_png);
  fs.writeFileSync(path.join(public_dir, "logo512.png"), square_png);
  await sharp(square_png).resize(192, 192).png().toFile(path.join(public_dir, "logo192.png"));

  console.log("[generate-icons] 完成：resources/icon.{ico,icns,png} + public/favicon.ico + logo192/512.png");
}

main().catch((e) => {
  console.error("[generate-icons] 出错：", e.message);
  process.exit(1);
});
