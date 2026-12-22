'use strict';
// Imita lo que hace el backend real en modo local, para probar el lanzador sin Java:
//   GET /config.js          -> 200 (el lanzador lo usa para saber que ya está listo)
//   /api/*                  -> exige el encabezado X-Lootlist-Token (403 si falta o no coincide)
//   POST /api/local/apagar  -> 202 y termina el proceso
const http = require('node:http');

const puerto = Number((process.argv.find((a) => a.startsWith('--server.port=')) || '').split('=')[1]);
const token = process.env.LOOTLIST_TOKEN || '';
const demoraArranque = Number(process.env.FALSO_DEMORA_MS || 0);

const servidor = http.createServer((req, res) => {
  if (req.url === '/config.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript' });
    return res.end("window.LOOTLIST = { modo: 'local', api: '/api' };\n");
  }
  if (req.url.startsWith('/api/') && token && req.headers['x-lootlist-token'] !== token) {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    return res.end('{"status":403}');
  }
  if (req.method === 'POST' && req.url === '/api/local/apagar') {
    res.writeHead(202);
    res.end();
    return setTimeout(() => process.exit(0), 100);
  }
  if (req.url === '/api/datos') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ datos: process.env.LOOTLIST_DATA }));
  }
  res.writeHead(404);
  res.end();
});

setTimeout(() => servidor.listen(puerto, '127.0.0.1'), demoraArranque);
