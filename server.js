const WebSocket = require('ws');
const http = require('http');
const url = require('url');

const server = http.createServer((req, res) => {
  // 1. CONFIGURACIÓN DE CORS (Esto quita el error de bloqueo)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Manejar peticiones OPTIONS (preflight)
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = url.parse(req.url, true);

  // 2. RUTA DE SALUD (Health Check para Koyeb)
  if (parsedUrl.pathname === '/healthz') {
    res.writeHead(200);
    res.end('OK');
    return;
  }

  // 3. RUTA DE VERIFICACIÓN (Esto quita el error 404)
  // Tu bot está llamando a la raíz "/" con parámetros
  if (parsedUrl.pathname === '/' && parsedUrl.query.action === 'verify') {
    const license = parsedUrl.query.license;
    console.log(`Verificando licencia: ${license}`);
    
    // Aquí podrías validar si la licencia es real. Por ahora, aceptamos todo:
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ 
      success: true, 
      message: 'Licencia válida',
      client: license 
    }));
    return;
  }

  // 4. NOTIFICACIONES POST
  if (req.method === 'POST' && req.url.startsWith('/notify/')) {
    const license = req.url.split('/')[2];
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      try {
        const { status } = JSON.parse(body);
        if (connections.has(license)) {
          const message = JSON.stringify({ type: 'status', pausado: status });
          connections.get(license).forEach(client => {
            if (client.readyState === WebSocket.OPEN) client.send(message);
          });
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true }));
      } catch (e) {
        res.writeHead(400);
        res.end('Invalid JSON');
      }
    });
    return;
  }

  // Si no entra en ninguna ruta anterior
  res.writeHead(404);
  res.end('Not Found');
});

// --- LÓGICA DE WEBSOCKET (Se mantiene igual) ---
const wss = new WebSocket.Server({ server });
const connections = new Map();

wss.on('connection', (ws, req) => {
  const urlParams = new URLSearchParams(req.url.split('?')[1]);
  const license = urlParams.get('license');
  if (!license) { ws.close(); return; }

  if (!connections.has(license)) connections.set(license, new Set());
  connections.get(license).add(ws);

  ws.on('close', () => {
    connections.get(license)?.delete(ws);
    if (connections.get(license)?.size === 0) connections.delete(license);
  });
});

const port = process.env.PORT || 8080;
server.listen(port, () => {
  console.log(`Servidor MegaGhost Pro activo en puerto ${port}`);
});