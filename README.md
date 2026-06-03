# AI 指示器（hld）

桌面悬浮红绿灯 / 像素小人指示器，通过 WebSocket 接收 MCP 状态（支持 Cursor、Claude Desktop、Windsurf、VS Code 等 MCP 客户端）。

## 开发调试（与 Agivar 一致：一条命令起 Electron）

在**项目根目录**执行（Windows 本机 PowerShell / CMD 推荐；WSL 下 Electron 窗口可能无法显示）：

```bash
npm install
npm run dev
```

或：

```bash
npm start
```

（`start` 已指向 `dev`，不再单独打开浏览器。）

会同时启动：

1. **渲染进程**：CRA 开发服务器 `http://127.0.0.1:3000`（`BROWSER=none`，不自动开浏览器）
2. **Electron 主进程**：加载上述地址，弹出透明悬浮窗（红绿灯界面）

首次运行若卡在 `Downloading Electron binary...`，请等待下载完成，不要 Ctrl+C 中断。

### 常见问题

| 现象 | 原因 | 处理 |
|------|------|------|
| 终端里 `electron exited with code 0` 且 renderer 也停了 | 已有安装版/旧 dev 实例占用了单实例锁，Electron 秒退；旧版 `concurrently -k` 会连带杀掉 CRA | 任务管理器结束 **AI指示器** / **Electron** 后重跑 `npm run dev`；若 CRA 仍在跑，可另开终端执行 `npm run dev:electron` |
| 关闭悬浮窗后 dev 终端仍挂着 | 正常：隐藏不等于退出，WebSocket 仍在 | 菜单 **退出**，或设置里 **退出程序** |
| 端口 8187 冲突 | 安装版与 dev 同时跑 | 结束其中一个，或在设置里改端口 |

### 与 `npm start`（旧 CRA 行为）的区别

| 命令 | 行为 |
|------|------|
| `npm run dev` / `npm start` | Electron 悬浮窗 + 热更新（**日常开发用这个**） |
| `npm run dev:renderer` | 仅 CRA，不启 Electron（一般不需要） |
| `npm run build` | 生产构建到 `build/` |
| `npm run dist:win` | 打 Windows 安装包 |

Agivar 使用 `electron-vite` 的 `npm run dev`；本项目是 CRA + Electron，用 `concurrently` 达到同样「一条命令、只出桌面窗」的效果。

## MCP

见 [MCP_USAGE.md](./MCP_USAGE.md)。stdio 入口：`npm run mcp:stdio`。

## 打包

```bash
npm run dist:win
```

产物在 `release/`。
