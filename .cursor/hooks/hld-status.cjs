#!/usr/bin/env node
const path = require('path');
const { send_status } = require(path.join(__dirname, '../../mcp-server/ws_client.js'));

const status = process.argv[2] || 'off';

send_status(status).then((response) => {
  if (response.error) {
    process.stderr.write(`[hld-status] ${response.error}\n`);
  }
  process.exit(0);
});
