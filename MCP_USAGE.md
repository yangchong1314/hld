# HLD 状态灯 - MCP 使用指南

## 概述

这是 HLD 状态灯桌面插件，以红绿灯形式实时显示 agent 状态。支持通过 MCP (Model Context Protocol) 接口远程控制。

**核心流程**：安装桌面端 → 配置 Agent 自动启动 MCP → Agent 发送状态更新 → 红绿灯显示状态

---

## 快速开始

### 1. 安装桌面端插件

下载并安装插件后，启动应用即可。插件会自动：
- 在屏幕顶部中央显示红绿灯指示器
- 启动 WebSocket 服务器（端口 8187），等待接收状态更新

### 2. 配置 Agent 自动启动 MCP Server

在你的 Agent 配置文件中添加以下内容即可，无需手动启动：

```json
{
  "mcpServers": {
    "hld-status-light": {
      "command": "node",
      "args": [
        "mcp-server/server.js"
      ],
      "cwd": "/path/to/plugin/directory",
      "port": 8188
    }
  }
}
```

**配置完成后**：Agent 启动时会自动启动 MCP Server，并自动发现可用工具。

**配置参数说明：**

| 参数 | 必填 | 说明 |
|------|------|------|
| `command` | 是 | 启动命令，固定为 `node` |
| `args` | 是 | 命令参数，固定为 `["mcp-server/server.js"]` |
| `cwd` | 是 | 插件安装目录的绝对路径 |
| `port` | 否 | 端口号，默认 8188 |

---

## 备用：手动启动 MCP Server

如果不需要 Agent 自动管理，可以手动启动：

```bash
# 进入插件目录
cd /path/to/plugin

# 启动 MCP Server
npm run mcp:start
```

启动成功后会显示：`MCP Server running on http://localhost:8188`

---

## API 接口

### 1. 获取工具描述

```http
GET http://localhost:8188/mcp/describe
```

**响应示例：**
```json
{
  "name": "hld_status_light",
  "description": "用于控制 HLD 状态灯桌面插件",
  "functions": [
    {
      "name": "set_status",
      "description": "Set the status of the AI agent",
      "parameters": {
        "status": {
          "type": "string",
          "description": "The status to set. Must be one of: red (停止), yellow (运行中), green (完成), off (空闲)",
          "required": true
        }
      }
    },
    {
      "name": "get_status",
      "description": "Get information about the status indicator",
      "parameters": {}
    }
  ]
}
```

### 2. 调用工具

```http
POST http://localhost:8188/mcp/call
Content-Type: application/json
```

---

## 可用函数

### set_status - 设置状态

**参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `status` | string | 是 | 状态值，可选：`red`、`yellow`、`green`、`off` |

**调用示例：**

```json
{
  "name": "set_status",
  "parameters": {
    "status": "yellow"
  }
}
```

**成功响应：**
```json
{
  "result": {
    "success": true,
    "message": "Status updated to yellow"
  }
}
```

**失败响应：**
```json
{
  "error": "Invalid status: unknown. Must be one of: red, yellow, green, off"
}
```

### get_status - 获取状态信息

**参数：** 无

**调用示例：**

```json
{
  "name": "get_status",
  "parameters": {}
}
```

**响应：**
```json
{
  "result": {
    "message": "Use set_status to update the status"
  }
}
```

---

## 状态说明

| 状态值 | 颜色 | 含义 | 适用场景 |
|--------|------|------|----------|
| `red` | 🔴 红色 | 停止/错误 | 任务失败、出现错误、停止运行 |
| `yellow` | 🟡 黄色 | 运行中/处理中 | 正在执行任务、思考中、加载中 |
| `green` | 🟢 绿色 | 完成/成功 | 任务完成、执行成功 |
| `off` | ⚪ 灰色 | 空闲/未激活 | 等待任务、空闲状态 |

---

## 调用示例

### cURL

```bash
# 设置为运行中状态
curl -X POST http://localhost:8188/mcp/call \
  -H "Content-Type: application/json" \
  -d '{"name":"set_status","parameters":{"status":"yellow"}}'

# 设置为完成状态
curl -X POST http://localhost:8188/mcp/call \
  -H "Content-Type: application/json" \
  -d '{"name":"set_status","parameters":{"status":"green"}}'
```

### PowerShell

```powershell
Invoke-WebRequest -Uri http://localhost:8188/mcp/call `
  -Method POST `
  -Headers @{'Content-Type'='application/json'} `
  -Body '{"name":"set_status","parameters":{"status":"red"}}' `
  -UseBasicParsing
```

### Python

```python
import requests

url = "http://localhost:8188/mcp/call"
data = {
    "name": "set_status",
    "parameters": {"status": "yellow"}
}

response = requests.post(url, json=data)
print(response.json())
```

### JavaScript

```javascript
fetch('http://localhost:8188/mcp/call', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    name: 'set_status',
    parameters: { status: 'green' }
  })
})
.then(response => response.json())
.then(data => console.log(data));
```

---

## 使用流程示例

```
1. Agent 启动时设置状态为 "yellow"（运行中）
   POST /mcp/call {"name":"set_status","parameters":{"status":"yellow"}}

2. Agent 执行任务...

3. 任务完成时设置状态为 "green"（完成）
   POST /mcp/call {"name":"set_status","parameters":{"status":"green"}}

4. 任务失败时设置状态为 "red"（错误）
   POST /mcp/call {"name":"set_status","parameters":{"status":"red"}}

5. 空闲时设置状态为 "off"（空闲）
   POST /mcp/call {"name":"set_status","parameters":{"status":"off"}}
```

---

## 注意事项

1. **端口占用**：确保端口 8188 未被其他程序占用
2. **WebSocket 连接**：MCP Server 需要连接到 WebSocket 服务器（端口 8187）
3. **插件运行**：使用前需确保 HLD 状态灯已启动
4. **路径配置**：配置 `cwd` 时请使用绝对路径

---

## 故障排除

### 常见问题

| 问题 | 原因 | 解决方法 |
|------|------|----------|
| 连接被拒绝 | MCP Server 未启动 | 运行 `npm run mcp:start` |
| 端口被占用 | 8188 端口被占用 | 修改 `mcp-server/server.js` 中的端口号 |
| 状态不更新 | WebSocket 未连接 | 确保 HLD 状态灯已启动 |

### 查看日志

```bash
# 启动时会显示连接状态
MCP Server running on http://localhost:8188
MCP Server connected to WebSocket  # 表示连接成功
```

---

## 技术支持

如有问题，请联系插件开发者或查看项目文档。