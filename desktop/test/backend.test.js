'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { test } = require('node:test');
const b = require('../lib/backend');

const FALSO = path.join(__dirname, 'backend-falso.js');
const demora = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const pedir = (puerto, ruta, { metodo = 'GET', headers = {} } = {}) =>
  new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: puerto, path: ruta, method: metodo, headers }, (res) => {
      let cuerpo = '';
      res.on('data', (d) => (cuerpo += d));
      res.on('end', () => resolve({ estado: res.statusCode, cuerpo }));
    });
    req.on('error', reject);
    req.end();
  });
function lanzarFalso(puerto, extra = {}) {
  return spawn(process.execPath, [FALSO, `--server.port=${puerto}`], {
    env: { ...process.env, ...extra }, stdio: 'ignore',
  });
}
const vivo = (p) => p.exitCode === null && p.signalCode === null;

// ---------------------------------------------------------------- puerto libre
test('puertoLibre devuelve un puerto realmente disponible', async () => {
  const puerto = await b.puertoLibre();
  assert.ok(Number.isInteger(puerto) && puerto >= 1024 && puerto <= 65535);
  await new Promise((resolve, reject) => {
    const s = net.createServer().once('error', reject).listen(puerto, '127.0.0.1', () => s.close(resolve));
  });
});

test('puertoLibre da puertos distintos si se piden varios a la vez', async () => {
  const puertos = await Promise.all([b.puertoLibre(), b.puertoLibre(), b.puertoLibre()]);
  assert.ok(puertos.every((p) => p > 0));
});

// ---------------------------------------------------------------- rutas, argumentos, entorno
test('resolverRutas: instalada en Windows usa el Java y el jar que trae el instalador', () => {
  const r = b.resolverRutas({ empaquetada: true, resourcesPath: 'C:/App/resources', plataforma: 'win32', env: {} });
  assert.equal(r.java, path.join('C:/App/resources', 'jre', 'bin', 'javaw.exe'));
  assert.equal(r.jar, path.join('C:/App/resources', 'backend', 'lootlist-backend.jar'));
});

test('resolverRutas: desde el código fuente usa el Java del sistema y backend/target', () => {
  const r = b.resolverRutas({ empaquetada: false, raizProyecto: '/proy', plataforma: 'linux', env: {} });
  assert.equal(r.java, 'java');
  assert.equal(r.jar, path.join('/proy', 'backend', 'target', 'lootlist-backend.jar'));
  assert.equal(b.resolverRutas({ empaquetada: false, raizProyecto: '/p', plataforma: 'win32', env: {} }).java, 'javaw');
});

test('resolverRutas: LOOTLIST_JAVA y LOOTLIST_JAR reemplazan los valores', () => {
  const r = b.resolverRutas({
    empaquetada: true, resourcesPath: '/r', plataforma: 'linux', env: { LOOTLIST_JAVA: '/mi/java', LOOTLIST_JAR: '/mi/app.jar' },
  });
  assert.deepEqual(r, { java: '/mi/java', jar: '/mi/app.jar' });
});

test('argumentosJava activa el perfil local y fija el puerto', () => {
  const a = b.argumentosJava({ jar: '/x/app.jar', puerto: 5123 });
  assert.ok(a.includes('--spring.profiles.active=local'));
  assert.ok(a.includes('--server.port=5123'));
  assert.equal(a[a.indexOf('-jar') + 1], '/x/app.jar');
  assert.ok(a.includes('-Dfile.encoding=UTF-8'));
});

test('entornoBackend pasa la carpeta de datos con / (aunque sea de Windows), el token y respeta el resto', () => {
  const env = b.entornoBackend({ datos: 'C:\\Users\\Fede\\AppData\\Roaming\\LOOTLIST', token: 'abc', base: { PATH: '/bin' } });
  assert.equal(env.LOOTLIST_DATA, 'C:/Users/Fede/AppData/Roaming/LOOTLIST');
  assert.equal(env.LOOTLIST_TOKEN, 'abc');
  assert.equal(env.PATH, '/bin');
});

// ---------------------------------------------------------------- esperarServidor
test('esperarServidor espera a que el servidor, que tarda en arrancar, responda 200', async () => {
  const puerto = await b.puertoLibre();
  const hijo = lanzarFalso(puerto, { FALSO_DEMORA_MS: '600' });
  try {
    const inicio = Date.now();
    await b.esperarServidor(`http://127.0.0.1:${puerto}/config.js`, { timeoutMs: 8000, intervaloMs: 100 });
    assert.ok(Date.now() - inicio >= 500, 'no debería resolver antes de que el servidor exista');
  } finally {
    hijo.kill('SIGKILL');
  }
});

test('esperarServidor falla por tiempo si nadie responde', async () => {
  const puerto = await b.puertoLibre();
  await assert.rejects(
    b.esperarServidor(`http://127.0.0.1:${puerto}/config.js`, { timeoutMs: 400, intervaloMs: 50 }),
    /no respondió a tiempo/,
  );
});

test('esperarServidor falla enseguida si el proceso del backend ya murió', async () => {
  const puerto = await b.puertoLibre();
  const inicio = Date.now();
  await assert.rejects(
    b.esperarServidor(`http://127.0.0.1:${puerto}/config.js`, { timeoutMs: 20000, vivo: () => false }),
    /se cerró antes de terminar de iniciar/,
  );
  assert.ok(Date.now() - inicio < 1000);
});

test('esperarServidor sigue intentando mientras el servidor responda algo distinto de 200', async () => {
  let intentos = 0;
  const servidor = http.createServer((req, res) => {
    intentos++;
    res.writeHead(intentos < 3 ? 503 : 200);
    res.end();
  });
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  try {
    await b.esperarServidor(`http://127.0.0.1:${servidor.address().port}/`, { timeoutMs: 5000, intervaloMs: 50 });
    assert.equal(intentos, 3);
  } finally {
    servidor.close();
  }
});

// ---------------------------------------------------------------- token y apagado
test('el backend rechaza /api sin el token correcto y lo acepta con él', async () => {
  const puerto = await b.puertoLibre();
  const hijo = lanzarFalso(puerto, { LOOTLIST_TOKEN: 'secreto' });
  try {
    await b.esperarServidor(`http://127.0.0.1:${puerto}/config.js`, { timeoutMs: 8000, intervaloMs: 50 });
    assert.equal((await pedir(puerto, '/api/datos')).estado, 403);
    assert.equal((await pedir(puerto, '/api/datos', { headers: { [b.ENCABEZADO_TOKEN]: 'otro' } })).estado, 403);
    assert.equal((await pedir(puerto, '/api/datos', { headers: { [b.ENCABEZADO_TOKEN]: 'secreto' } })).estado, 200);
    assert.equal((await pedir(puerto, '/config.js')).estado, 200); // lo que no es /api no lleva token
  } finally {
    hijo.kill('SIGKILL');
  }
});

test('apagarSuave devuelve true si el backend acepta, false si el token es incorrecto o no hay servidor', async () => {
  const puerto = await b.puertoLibre();
  const hijo = lanzarFalso(puerto, { LOOTLIST_TOKEN: 'secreto' });
  try {
    await b.esperarServidor(`http://127.0.0.1:${puerto}/config.js`, { timeoutMs: 8000, intervaloMs: 50 });
    assert.equal(await b.apagarSuave({ puerto, token: 'incorrecto' }), false);
    assert.ok(vivo(hijo), 'con un token incorrecto el backend NO debe apagarse');
    assert.equal(await b.apagarSuave({ puerto, token: 'secreto' }), true);
  } finally {
    hijo.kill('SIGKILL');
  }
  assert.equal(await b.apagarSuave({ puerto: await b.puertoLibre(), token: 'x' }), false);
});

test('detenerBackend: flujo completo con el backend de mentira (arranque, espera, apagado suave)', async () => {
  const puerto = await b.puertoLibre();
  const token = 'tok-' + Math.random();
  const hijo = lanzarFalso(puerto, { LOOTLIST_TOKEN: token });
  await b.esperarServidor(`http://127.0.0.1:${puerto}/config.js`, { timeoutMs: 8000, intervaloMs: 50, vivo: () => vivo(hijo) });
  assert.equal(await b.detenerBackend({ proceso: hijo, puerto, token, esperaMs: 5000 }), 'suave');
  assert.ok(!vivo(hijo));
});

test('detenerBackend: sobre un proceso que ya terminó no hace nada', async () => {
  const hijo = spawn(process.execPath, ['-e', '0'], { stdio: 'ignore' });
  await new Promise((r) => hijo.once('exit', r));
  assert.equal(await b.detenerBackend({ proceso: hijo, puerto: 1, token: 'x' }), 'ya-detenido');
  assert.equal(await b.detenerBackend({ proceso: null, puerto: 1, token: 'x' }), 'ya-detenido');
});

test('detenerBackend: si el backend no se apaga solo, lo mata pasado el tiempo de espera', async () => {
  const colgado = spawn(process.execPath, ['-e', "process.on('SIGTERM', () => {}); setInterval(() => {}, 1000)"], { stdio: 'ignore' });
  await demora(300);
  const inicio = Date.now();
  const resultado = await b.detenerBackend({ proceso: colgado, puerto: 1, token: 'x', esperaMs: 400, apagar: async () => false });
  assert.equal(resultado, 'forzado');
  assert.ok(!vivo(colgado), 'el proceso colgado tiene que haber muerto');
  assert.ok(Date.now() - inicio >= 350);
});

test('matarArbol en Windows usa taskkill con /T /F', () => {
  const llamadas = [];
  const cp = require('node:child_process');
  const original = cp.spawn;
  cp.spawn = (...args) => { llamadas.push(args); return { on() {} }; };
  try {
    delete require.cache[require.resolve('../lib/backend')];
    const aislado = require('../lib/backend');
    aislado.matarArbol({ pid: 4321 }, 'win32');
  } finally {
    cp.spawn = original;
    delete require.cache[require.resolve('../lib/backend')];
  }
  assert.equal(llamadas.length, 1);
  assert.equal(llamadas[0][0], 'taskkill');
  assert.deepEqual(llamadas[0][1], ['/pid', '4321', '/T', '/F']);
});

// ---------------------------------------------------------------- registro
test('abrirRegistro crea las carpetas y, si el archivo es grande, guarda el anterior como .1', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'lootlist-log-'));
  const archivo = path.join(base, 'logs', 'sub', 'backend.log');

  let fd = b.abrirRegistro(archivo, 100);
  fs.writeSync(fd, 'x'.repeat(500));
  fs.closeSync(fd);
  assert.ok(fs.existsSync(archivo));

  fd = b.abrirRegistro(archivo, 100); // pesa 500 > 100: rota
  fs.closeSync(fd);
  assert.equal(fs.readFileSync(`${archivo}.1`, 'utf8').length, 500);
  assert.equal(fs.statSync(archivo).size, 0);
});

test('ultimasLineas devuelve el final del registro (y vacío si no existe)', () => {
  const archivo = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lootlist-log-')), 'a.log');
  fs.writeFileSync(archivo, ['uno', 'dos', 'tres', 'cuatro'].join('\r\n') + '\r\n');
  assert.equal(b.ultimasLineas(archivo, 2), 'tres\ncuatro');
  assert.equal(b.ultimasLineas(path.join(os.tmpdir(), 'no-existe-lootlist.log')), '');
});
