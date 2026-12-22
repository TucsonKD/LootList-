'use strict';
// LOOTLIST! de escritorio: arranca el backend (Java) en segundo plano, espera a que responda, abre una ventana
// con la aplicación y, al cerrar, apaga el backend. Toda la lógica de procesos está en lib/backend.js.

const { app, BrowserWindow, Menu, dialog, session, shell } = require('electron');
const { spawn } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const backend = require('./lib/backend');

app.setName('LOOTLIST');
const carpetaDatos = path.join(app.getPath('appData'), 'LOOTLIST'); // %APPDATA%\LOOTLIST en Windows
app.setPath('userData', carpetaDatos);
const archivoRegistro = path.join(carpetaDatos, 'logs', 'backend.log');

let ventana = null;
let proceso = null;
let puerto = 0;
let token = '';
let cerrando = false;
let cerrado = false;

// Una sola copia a la vez: la base de datos es un archivo y no admite dos programas abiertos sobre él.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!ventana) return;
    if (ventana.isMinimized()) ventana.restore();
    ventana.focus();
  });
  app.whenReady().then(iniciar);
}

function origenApp() {
  return `http://127.0.0.1:${puerto}`;
}

async function iniciar() {
  armarMenu();
  ventana = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 380,
    minHeight: 560,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#7dd3fc',
    title: 'LOOTLIST!',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, devTools: !app.isPackaged },
  });
  ventana.once('ready-to-show', () => ventana.show());
  ventana.on('closed', () => (ventana = null));
  protegerNavegacion(ventana);

  await ventana.loadFile(path.join(__dirname, 'loading.html'));
  try {
    await arrancarBackend();
    await ventana.loadURL(`${origenApp()}/`);
    const autocierre = Number(process.env.LOOTLIST_AUTOCIERRE_MS); // solo para pruebas automáticas
    if (autocierre > 0) setTimeout(() => app.quit(), autocierre);
  } catch (error) {
    mostrarErrorYSalir(error);
  }
}

async function arrancarBackend() {
  const rutas = backend.resolverRutas({
    empaquetada: app.isPackaged,
    resourcesPath: process.resourcesPath,
    raizProyecto: path.join(__dirname, '..'),
  });
  if (!fs.existsSync(rutas.jar)) {
    throw new Error(`No se encontró el servidor de la aplicación (${rutas.jar}). Reinstalá LOOTLIST.`);
  }

  puerto = await backend.puertoLibre();
  token = crypto.randomBytes(24).toString('hex');

  // Solo esta ventana conoce el token: a la API de LOOTLIST no puede entrar ninguna otra página ni programa.
  session.defaultSession.webRequest.onBeforeSendHeaders({ urls: [`${origenApp()}/*`] }, (detalles, devolver) => {
    detalles.requestHeaders[backend.ENCABEZADO_TOKEN] = token;
    devolver({ requestHeaders: detalles.requestHeaders });
  });

  const registro = backend.abrirRegistro(archivoRegistro);
  proceso = spawn(rutas.java, backend.argumentosJava({ jar: rutas.jar, puerto }), {
    env: backend.entornoBackend({ datos: carpetaDatos, token }),
    stdio: ['ignore', registro, registro],
    windowsHide: true,
  });
  proceso.on('error', (error) => mostrarErrorYSalir(new Error(`No se pudo iniciar Java: ${error.message}`)));
  proceso.on('exit', (codigo) => {
    if (!cerrando) mostrarErrorYSalir(new Error(`El servidor se cerró inesperadamente (código ${codigo}).`));
  });

  await backend.esperarServidor(`${origenApp()}/config.js`, {
    timeoutMs: 90000,
    vivo: () => proceso.exitCode === null && proceso.signalCode === null,
  });
}

/** Los links de compra se abren en el navegador de siempre; la ventana nunca sale de la aplicación. */
function protegerNavegacion(ventanaProtegida) {
  const abrirAfuera = (url) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
  };
  ventanaProtegida.webContents.setWindowOpenHandler(({ url }) => {
    abrirAfuera(url);
    return { action: 'deny' };
  });
  ventanaProtegida.webContents.on('will-navigate', (evento, url) => {
    if (url.startsWith('file:') || (puerto && url.startsWith(origenApp()))) return;
    evento.preventDefault();
    abrirAfuera(url);
  });
}

function armarMenu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: 'Archivo',
      submenu: [
        { label: 'Abrir carpeta de datos', click: () => shell.openPath(carpetaDatos) },
        { label: 'Ver registro del servidor', click: () => shell.showItemInFolder(archivoRegistro) },
        { type: 'separator' },
        { label: 'Salir', role: 'quit' },
      ],
    },
    {
      label: 'Ver',
      submenu: [
        { label: 'Aumentar zoom', role: 'zoomIn' },
        { label: 'Reducir zoom', role: 'zoomOut' },
        { label: 'Tamaño normal', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'Pantalla completa', role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Ayuda',
      submenu: [
        {
          label: 'Acerca de LOOTLIST',
          click: () => dialog.showMessageBox({
            type: 'info',
            title: 'LOOTLIST!',
            message: `LOOTLIST! ${app.getVersion()}`,
            detail: `Tus datos están en:\n${carpetaDatos}`,
          }),
        },
      ],
    },
  ]));
}

function mostrarErrorYSalir(error) {
  if (cerrando) return;
  cerrando = true;
  const detalle = backend.ultimasLineas(archivoRegistro);
  dialog.showMessageBoxSync({
    type: 'error',
    title: 'LOOTLIST!',
    message: 'No se pudo iniciar la aplicación.',
    detail: `${error.message}\n\nRegistro: ${archivoRegistro}${detalle ? `\n\n${detalle}` : ''}`,
  });
  if (proceso) backend.matarArbol(proceso);
  cerrado = true;
  app.quit();
}

// Al salir, se apaga el backend con cortesía (cierra la base) antes de terminar el programa.
app.on('before-quit', (evento) => {
  if (cerrado) return;
  evento.preventDefault();
  cerrando = true;
  backend.detenerBackend({ proceso, puerto, token }).finally(() => {
    cerrado = true;
    app.quit();
  });
});

app.on('window-all-closed', () => app.quit());
