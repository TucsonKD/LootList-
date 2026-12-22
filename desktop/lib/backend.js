'use strict';
// Lógica para manejar el backend (el proceso Java). Está separada de main.js, que depende de Electron,
// para poder probarla con el ejecutor de tests de Node (ver test/backend.test.js).

const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ENCABEZADO_TOKEN = 'X-Lootlist-Token';

/** Le pide al sistema un puerto libre en 127.0.0.1 (así nunca choca con otro programa). */
function puertoLibre() {
  return new Promise((resolve, reject) => {
    const servidor = net.createServer();
    servidor.unref();
    servidor.on('error', reject);
    servidor.listen(0, '127.0.0.1', () => {
      const { port } = servidor.address();
      servidor.close(() => resolve(port));
    });
  });
}

/**
 * Dónde están el Java y el jar. Instalada: dentro de resources (los incluye el instalador).
 * Desde el código fuente: el Java del sistema y backend/target. Las variables LOOTLIST_JAVA y LOOTLIST_JAR
 * permiten reemplazarlos.
 */
function resolverRutas({ empaquetada, resourcesPath, raizProyecto, plataforma = process.platform, env = process.env }) {
  const exe = plataforma === 'win32' ? 'javaw.exe' : 'java';
  let java;
  let jar;
  if (empaquetada) {
    java = path.join(resourcesPath, 'jre', 'bin', exe);
    jar = path.join(resourcesPath, 'backend', 'lootlist-backend.jar');
  } else {
    java = plataforma === 'win32' ? 'javaw' : 'java';
    jar = path.join(raizProyecto, 'backend', 'target', 'lootlist-backend.jar');
  }
  return { java: env.LOOTLIST_JAVA || java, jar: env.LOOTLIST_JAR || jar };
}

function argumentosJava({ jar, puerto }) {
  return [
    '-Xmx384m',
    '-XX:+UseSerialGC',
    '-XX:TieredStopAtLevel=1', // arranque más rápido y menos memoria: alcanza de sobra para una persona
    '-Dfile.encoding=UTF-8',
    '-Djava.awt.headless=true',
    '-jar', jar,
    '--spring.profiles.active=local',
    `--server.port=${puerto}`,
  ];
}

/** Variables de entorno del backend: carpeta de datos (con / aunque sea Windows) y el token secreto. */
function entornoBackend({ datos, token, base = process.env }) {
  return { ...base, LOOTLIST_DATA: datos.replace(/\\/g, '/'), LOOTLIST_TOKEN: token };
}

/** Espera a que la URL responda 200. Falla si vence el tiempo o si el proceso del backend ya murió. */
function esperarServidor(url, { timeoutMs = 60000, intervaloMs = 300, vivo = () => true } = {}) {
  const limite = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const intentar = () => {
      if (!vivo()) return reject(new Error('El servidor se cerró antes de terminar de iniciar.'));
      if (Date.now() > limite) return reject(new Error('El servidor no respondió a tiempo.'));
      const pedido = http.get(url, { timeout: 2000 }, (respuesta) => {
        respuesta.resume();
        if (respuesta.statusCode === 200) resolve();
        else setTimeout(intentar, intervaloMs);
      });
      pedido.on('error', () => setTimeout(intentar, intervaloMs));
      pedido.on('timeout', () => pedido.destroy());
    };
    intentar();
  });
}

/** Pide al backend que se apague solo: así cierra la base de datos limpiamente. Devuelve true si aceptó. */
function apagarSuave({ puerto, token }) {
  return new Promise((resolve) => {
    const pedido = http.request(
      { host: '127.0.0.1', port: puerto, path: '/api/local/apagar', method: 'POST', headers: { [ENCABEZADO_TOKEN]: token }, timeout: 2000 },
      (respuesta) => {
        respuesta.resume();
        resolve(respuesta.statusCode === 202);
      },
    );
    pedido.on('error', () => resolve(false));
    pedido.on('timeout', () => {
      pedido.destroy();
      resolve(false);
    });
    pedido.end();
  });
}

/** Mata el proceso y todos sus hijos (en Windows hace falta taskkill). */
function matarArbol(proceso, plataforma = process.platform) {
  if (plataforma === 'win32') {
    spawn('taskkill', ['/pid', String(proceso.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
  } else {
    try {
      proceso.kill('SIGKILL');
    } catch {
      /* ya había terminado */
    }
  }
}

const yaTermino = (proceso) => proceso.exitCode !== null || proceso.signalCode !== null;
const demora = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Detiene el backend: primero con cortesía (se apaga solo y cierra la base); si no lo logra en esperaMs, lo mata.
 * Devuelve 'ya-detenido', 'suave' o 'forzado'.
 */
async function detenerBackend({ proceso, puerto, token, esperaMs = 8000, plataforma, matar = matarArbol, apagar = apagarSuave }) {
  if (!proceso || yaTermino(proceso)) return 'ya-detenido';
  const salio = new Promise((resolve) => proceso.once('exit', () => resolve(true)));
  await apagar({ puerto, token });
  if (await Promise.race([salio, demora(esperaMs).then(() => false)])) return 'suave';
  matar(proceso, plataforma);
  await Promise.race([salio, demora(2000)]);
  return 'forzado';
}

/** Abre el archivo de registro del backend; si ya pesa mucho, guarda el anterior como .1 y empieza de cero. */
function abrirRegistro(archivo, maxBytes = 5 * 1024 * 1024) {
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  try {
    if (fs.statSync(archivo).size > maxBytes) fs.renameSync(archivo, `${archivo}.1`);
  } catch {
    /* no existía todavía */
  }
  return fs.openSync(archivo, 'a');
}

/** Últimas líneas del registro, para mostrarlas si el servidor no pudo iniciar. */
function ultimasLineas(archivo, cantidad = 12) {
  try {
    return fs.readFileSync(archivo, 'utf8').trimEnd().split(/\r?\n/).slice(-cantidad).join('\n');
  } catch {
    return '';
  }
}

module.exports = {
  ENCABEZADO_TOKEN, puertoLibre, resolverRutas, argumentosJava, entornoBackend, esperarServidor,
  apagarSuave, matarArbol, detenerBackend, abrirRegistro, ultimasLineas,
};
