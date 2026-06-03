# AI 指示器 - MCP 通用配置指南

桌面 **AI指示器** 通过 **WebSocket** 显示红绿灯；任意支持 **MCP（stdio）** 的 AI 客户端均可调用 `set_status` / `get_status` 更新状态。

> 占位符 `{{WS_PORT}}`、`{{HLD_ROOT}}`、`{{MCP_STDIO_PATH}}`、`{{CONFIG_PATH}}` 在应用 **设置 → 复制 MCP 配置说明** 时会自动替换为本机路径与端口。

---

## 1. 启动桌面端

安装并打开 **AI指示器**。默认 WebSocket 端口：**8187**（可在设置中修改）。

关闭悬浮窗只会隐藏到托盘，**不会退出**；要释放端口请用 **退出程序** 或托盘右键退出。

---

## 2. 通用 MCP 服务配置（所有平台共用）

下列 JSON 是 **标准 MCP stdio 服务定义**，合并进你使用的客户端配置文件即可（键名均为 `mcpServers`，结构相同）：

```json
{
  "mcpServers": {
    "hld-status-light": {
      "command": "node",
      "args": ["{{MCP_STDIO_PATH}}"],
      "env": {
        "HLD_CONFIG_PATH": "{{CONFIG_PATH}}"
      }
    }
  }
}
```

| 字段 | 说明 |
|------|------|
| `command` | 固定为 `node`（需已安装 Node.js 并在 PATH 中） |
| `args` | `mcp_stdio.cjs` 的**绝对路径**（Windows 安装版一般在 `…/resources/app.asar.unpacked/mcp-server/`） |
| `HLD_CONFIG_PATH` | 桌面端 `config.json` 路径，保证 MCP 与指示器使用**同一端口** |

### MCP 工具

| 工具 | 参数 | 说明 |
|------|------|------|
| `set_status` | `status`: `red` \| `yellow` \| `green` \| `off` | 更新指示器 |
| `get_status` | 无 | 返回使用说明 |

**状态含义：** `red` 错误/停止 · `yellow` 处理中 · `green` 完成 · `off` 空闲

保存配置后，在对应客户端中 **重启 MCP / 重载 MCP 服务**，确认出现 `hld-status-light`。

---

## 3. 各平台配置文件位置

将上一节的 `mcpServers` **合并**进下表中的 JSON 文件（若文件已存在其他服务，只追加 `hld-status-light` 条目，勿覆盖整个文件）。

| 平台 / 客户端 | 配置文件路径 | 说明 |
|---------------|--------------|------|
| **Cursor** | 项目 `.cursor/mcp.json` 或用户目录 `~/.cursor/mcp.json` | 设置 → MCP → 刷新；控灯规则见第 4 节 |
| **Claude Desktop** | Windows：`%APPDATA%\Claude\claude_desktop_config.json`<br>macOS：`~/Library/Application Support/Claude/claude_desktop_config.json` | 编辑后完全退出 Claude 再打开 |
| **Windsurf** | `~/.codeium/windsurf/mcp_config.json` | Cascade → MCP 设置中可打开 |
| **VS Code**（MCP 扩展） | 项目 `.vscode/mcp.json` 或用户 `settings.json` 中的 MCP 段 | 以所用 MCP 扩展文档为准，stdio 字段同上 |
| **Zed** | `~/.config/zed/settings.json` 内 `context_servers` | 需按 Zed MCP 文档包装为 context server |
| **Cline / Roo Code 等** | 扩展设置里的 MCP Servers 列表 | 界面中添加：Command=`node`，Args=`{{MCP_STDIO_PATH}}`，Env 同上 |
| **其他 MCP 客户端** | 查阅其「stdio MCP server」文档 | 只要支持 `command` + `args` + `env` 即可使用本节 JSON |

**Windows 路径提示：** JSON 内反斜杠写 doubled `\\`，或改用正斜杠 `/`。

---

## 4. 让 AI 自动控灯（可选）

MCP 只提供工具；要让 Agent **每次对话都主动调用** `set_status`，需要把下面的行为规范写进你当前客户端能识别的**持久规则 / 系统指令**里。  
各平台文件名、目录、格式各不相同，**不必手工查文档**——把 **4.2 整段** 发给你的 Agent，让它根据当前环境自行落地。

### 4.1 行为规范（Agent 必须遵守）

无论规则写在哪个文件、哪种格式，**实质内容**应包含以下约定（复制配置说明时路径与端口已替换）：

~~~~markdown
# AI 指示器状态灯（强制）

控制桌面 **AI指示器**（WebSocket `ws://localhost:{{WS_PORT}}`）。**每次处理用户任务都必须真正调用，不得只说明不执行。**

## 调用方式（按优先级）

1. **MCP 工具**（首选）：服务 `hld-status-light` → 工具 `set_status`，参数 `status`：`red` | `yellow` | `green` | `off`
2. **MCP 不可用时**（备用，必须执行 shell）：

```bash
node -e "process.env.HLD_CONFIG_PATH='{{CONFIG_PATH}}';require('{{HLD_ROOT}}/mcp-server/ws_client.js').send_status('yellow')"
```

（将 `yellow` 换成对应状态）

## 必须执行的时机

- **开始处理用户消息** → `yellow`
- **任务成功结束** → `green`
- **失败/报错** → `red`
- **纯闲聊** → `off`

## 硬性要求

- 必须真正发起 MCP 或 shell 调用。
- WebSocket 未连接时，提示用户先启动 **AI指示器**。
- 本机 MCP 脚本：`{{MCP_STDIO_PATH}}`；配置文件：`{{CONFIG_PATH}}`
~~~~

**状态含义：** `red` 错误/停止 · `yellow` 处理中 · `green` 完成 · `off` 空闲

### 4.2 交给 Agent 自行配置规则（推荐）

将下面 **整段** 复制到任意 AI 客户端的新对话中，让 Agent **自己** 查找该平台/项目的规则机制并写入 4.1 的内容（例如 Cursor Rules、Claude Custom Instructions、Windsurf Cascade Rules、VS Code 扩展规则、`AGENTS.md`、`.github/copilot-instructions.md` 等）：

```markdown
## 任务：在本环境持久化「AI 指示器」控灯规则

请根据**你当前运行的 AI 客户端与项目结构**，自行完成：

1. **调研**：该平台如何把规则/系统指令持久化到项目或用户配置，并能在后续每次对话自动生效（always apply / 项目级 rules / AGENTS.md 等）。
2. **写入**：把下面「行为规范」原样写入合适位置；若需 frontmatter 或特定扩展名，由你按平台规范添加。
3. **验证**：写完后告诉我：规则文件路径、如何确认已加载、若未生效该如何排查。
4. **兜底**：若平台无法持久化规则，则在项目 `AGENTS.md`（或等价文件）中记录该规范，并承诺在每次对话开始时执行控灯。

### 行为规范（必须完整写入）

# AI 指示器状态灯（强制）

控制桌面 **AI指示器**（WebSocket `ws://localhost:{{WS_PORT}}`）。**每次处理用户任务都必须真正调用，不得只说明不执行。**

## 调用方式（按优先级）

1. **MCP 工具**（首选）：服务 `hld-status-light` → 工具 `set_status`，参数 `status`：`red` | `yellow` | `green` | `off`
2. **MCP 不可用时**（备用，必须执行 shell）：

node -e "process.env.HLD_CONFIG_PATH='{{CONFIG_PATH}}';require('{{HLD_ROOT}}/mcp-server/ws_client.js').send_status('yellow')"

（将 yellow 换成对应状态）

## 必须执行的时机

- 开始处理用户消息 → yellow
- 任务成功结束 → green
- 失败/报错 → red
- 纯闲聊 → off

## 硬性要求

- 必须真正发起 MCP 或 shell 调用。
- WebSocket 未连接时，提示用户先启动 AI指示器。
- MCP 已按文档配置：command=node，args={{MCP_STDIO_PATH}}，env.HLD_CONFIG_PATH={{CONFIG_PATH}}

请先确认 MCP 服务 `hld-status-light` 可用，再配置规则。
```

**说明：** 你只需粘贴一次；后续换 Cursor、Claude、Windsurf 等客户端时，**重新把 4.2 发给新环境的 Agent** 即可，无需改本文档。

### 4.3 常见规则载体（供 Agent 参考，非手工步骤）

Agent 配置时可优先查找下表；**用户不必逐条操作**，仅作检索线索：

| 类型 | 常见位置（因版本而异） |
|------|------------------------|
| 项目 Rules | `.cursor/rules/*.mdc`、`.windsurf/rules/`、扩展自定义 rules 目录 |
| 全局 / 用户指令 | Claude Custom Instructions、客户端 Settings → Rules |
| 项目说明 | `AGENTS.md`、`CLAUDE.md`、`.github/copilot-instructions.md` |
| 会话级 | 无法持久化时，在 4.2 中要求 Agent 写入 `AGENTS.md` 并在每轮对话遵守 |

---

## 5. 修改 WebSocket 端口

1. AI指示器 → **设置** → 修改端口 → **保存**
2. 再次 **复制 MCP 配置说明**（`HLD_CONFIG_PATH` 不变，端口写在 config 内）
3. 更新规则/系统提示中的 `{{WS_PORT}}` 为相同端口
4. 重启各客户端的 MCP 服务

---

## 6. 备用：Shell 直发 WebSocket（不经过 MCP）

```bash
node -e "require('{{HLD_ROOT}}/mcp-server/ws_client.js').send_status('yellow')"
```

PowerShell：

```powershell
$env:HLD_CONFIG_PATH='{{CONFIG_PATH}}'
node -e "require('{{HLD_ROOT}}/mcp-server/ws_client.js').send_status('green')"
```

---

## 7. 退出与单实例

| 方式 | 效果 |
|------|------|
| 设置页 **退出程序** | 完全退出，释放端口 |
| 关闭悬浮窗 | 仅隐藏到托盘 |
| 再次启动 | 单实例，显示已有窗口 |

---

## 故障排除

| 现象 | 处理 |
|------|------|
| 端口被占用 | 结束旧进程或改端口 |
| MCP 连不上 / 灯不变 | 确认 AI指示器已运行；`HLD_CONFIG_PATH` 指向当前 config |
| 客户端无 MCP 工具 | 检查 JSON 路径与 `node` 是否在 PATH；查看客户端 MCP 日志 |
| 改端口后无效 | 保存设置后重新复制配置并重启 MCP |

---

## 本机路径参考（复制配置说明后已替换）

- WebSocket：`ws://localhost:{{WS_PORT}}`
- 资源目录：`{{HLD_ROOT}}`
- MCP 脚本：`{{MCP_STDIO_PATH}}`
- 配置文件：`{{CONFIG_PATH}}`
