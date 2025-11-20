// backend/server.js
// Run with: node backend/server.js
// Requires: npm install ws

const http = require('http');
const WebSocket = require('ws');

const port = process.env.PORT || 8080;
const server = http.createServer((req, res) => {
    res.writeHead(200);
    res.end('AeroSpray WebSocket Server Running');
});

const wss = new WebSocket.Server({ server });

const clients = new Set();
const AUTH_TOKENS = new Set(['aerospray-demo-token']); 

function broadcast(msg, exceptSocket = null) {
  const raw = JSON.stringify(msg);
  for (const ws of clients) {
    if (ws.readyState === WebSocket.OPEN && ws !== exceptSocket) {
      ws.send(raw);
    }
  }
}

wss.on('connection', function connection(ws, req) {
  ws.isAlive = true;
  clients.add(ws);
  console.log('Client connected');

  ws.on('pong', () => { ws.isAlive = true; });

  ws.on('message', (data) => {
    let msg;
    try { msg = JSON.parse(data); } catch(e) { return; }

    // 1. Authentication
    if (msg.type === 'auth') {
      if (!AUTH_TOKENS.has(msg.token)) {
        ws.send(JSON.stringify({type:'error', message:'invalid token'}));
        ws.terminate();
        return;
      }
      ws.token = msg.token;
      ws.send(JSON.stringify({type:'ack', message:'authenticated'}));
      return;
    }

    // 2. Location Updates (Device -> Server -> Clients)
    if (msg.type === 'location') {
      // Validate minimal requirements
      if (!msg.id || typeof msg.lat !== 'number' || typeof msg.lng !== 'number') return;
      
      // Add server timestamp if missing
      if (!msg.ts) msg.ts = Date.now();

      // Broadcast to everyone else (e.g., Farmer Dashboard)
      broadcast({type:'update', payload: msg}, ws);
      return;
    }
  });

  ws.on('close', () => { 
      clients.delete(ws); 
  });
});

// Heartbeat to clean up dead connections
setInterval(() => {
  for (const ws of clients) {
    if (!ws.isAlive) { ws.terminate(); clients.delete(ws); continue; }
    ws.isAlive = false;
    ws.ping(() => {});
  }
}, 30000);

server.listen(port, () => console.log(`WebSocket server listening on port ${port}`));