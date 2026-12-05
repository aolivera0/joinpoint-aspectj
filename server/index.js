// JoinPoint · servidor HTTP + Socket.IO
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import QRCode from 'qrcode';
import { cargarDeck } from './deck.js';
import { Juego } from './juego.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUERTO = Number(process.env.PORT) || 3000;
const DIR_CONTENIDO = path.join(RAIZ, 'contenido');
const DIR_DATOS = process.env.DIR_DATOS || path.join(RAIZ, 'data');
const ARCHIVO_ESTADO = path.join(DIR_DATOS, 'estado.json');
const PRODUCCION = process.env.NODE_ENV === 'production';
const URL_PUBLICA = process.env.URL_PUBLICA || null;
const INICIO = Date.now(); // cambia en cada arranque: la vista previa lo usa para recargar

// Clave del control. En desarrollo hay una fija para no tener que copiarla en cada reinicio.
let CLAVE_CONTROL = process.env.CONTROL_KEY;
if (!CLAVE_CONTROL) {
  CLAVE_CONTROL = PRODUCCION ? crypto.randomBytes(6).toString('base64url') : 'joinpoint';
  console.warn(`Sin CONTROL_KEY: la clave del control es «${CLAVE_CONTROL}».`);
}
const claveValida = (c) =>
  typeof c === 'string' && c.length === CLAVE_CONTROL.length && crypto.timingSafeEqual(Buffer.from(c), Buffer.from(CLAVE_CONTROL));

// ---------------------------------------------------------------- contenido y juego

const { deck, problemas } = cargarDeck(DIR_CONTENIDO);
const nErrores = problemas.filter((p) => p.nivel === 'error').length;
console.log(`Contenido: ${deck.items.length} diapositivas y preguntas en ${deck.secciones.length} secciones.`);
if (nErrores) console.warn(`  ${nErrores} errores en el contenido. Ejecuta «npm run check» para verlos.`);

const juego = new Juego(deck, { alCambiar: (alcance) => difundir(alcance) });

try {
  const guardado = JSON.parse(fs.readFileSync(ARCHIVO_ESTADO, 'utf8'));
  if (juego.restaurar(guardado)) console.log(`Partida recuperada: ${juego.jugadores.size} jugadores, fase «${juego.fase}».`);
  else console.log('Había una partida guardada de otro contenido; se empieza de cero.');
} catch (e) {
  if (e.code !== 'ENOENT') console.warn('No se pudo leer la partida guardada:', e.message);
}

// Guardado: tras cada cambio, agrupando ráfagas.
let guardadoPendiente = null;
function guardarPronto() {
  if (guardadoPendiente) return;
  guardadoPendiente = setTimeout(() => {
    guardadoPendiente = null;
    guardarAhora();
  }, 250);
}
function guardarAhora() {
  try {
    fs.mkdirSync(DIR_DATOS, { recursive: true });
    const tmp = ARCHIVO_ESTADO + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(juego.serializar()));
    fs.renameSync(tmp, ARCHIVO_ESTADO);
  } catch (e) {
    console.warn('No se pudo guardar la partida:', e.message);
  }
}

// ---------------------------------------------------------------- HTTP

const app = express();
app.set('trust proxy', true); // Render pone el servidor detrás de un proxy HTTPS
const servidor = http.createServer(app);
const io = new Server(servidor, { maxHttpBufferSize: 16 * 1024 });

const estatico = (carpeta) => express.static(path.join(RAIZ, carpeta), { extensions: ['html'] });

// Fuentes locales: el día de la exposición no dependemos de Google Fonts.
app.use('/fuentes/bricolage', estatico('node_modules/@fontsource/bricolage-grotesque/files'));
app.use('/fuentes/atkinson', estatico('node_modules/@fontsource/atkinson-hyperlegible/files'));
app.use('/fuentes/jetbrains', estatico('node_modules/@fontsource/jetbrains-mono/files'));

app.use('/comun', estatico('public/comun'));
app.use('/contenido/img', estatico('contenido/img'));
app.get('/salud', (_req, res) => res.type('text').send('ok'));

/** IP de la red local, para que el QR sirva a los celulares cuando se prueba en la laptop. */
function ipLocal() {
  for (const lista of Object.values(os.networkInterfaces())) {
    for (const d of lista || []) if (d.family === 'IPv4' && !d.internal) return d.address;
  }
  return null;
}

/** URL a la que entra el público: URL_PUBLICA, o la de esta petición (con la IP local si es localhost). */
function urlUnion(req) {
  if (URL_PUBLICA) return URL_PUBLICA.replace(/\/?$/, '/');
  let host = req.get('host') || `localhost:${PUERTO}`;
  if (/^(localhost|127\.|\[::1\])/.test(host)) {
    const ip = ipLocal();
    if (ip) host = host.replace(/^(localhost|127\.[\d.]+|\[::1\])/, ip);
  }
  return `${req.protocol}://${host}/`;
}

const qrCache = new Map();
app.get('/api/union', async (req, res) => {
  const url = urlUnion(req);
  if (!qrCache.has(url)) {
    qrCache.set(url, await QRCode.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#15142B', light: '#FFFFFF' } }));
  }
  res.json({ url, urlCorta: url.replace(/^https?:\/\//, '').replace(/\/$/, ''), qr: qrCache.get(url) });
});

// Vista previa del contenido (incluye respuestas): libre en desarrollo, con clave en producción.
app.get('/api/previa', (req, res) => {
  if (PRODUCCION && !claveValida(req.get('x-clave'))) return res.status(403).json({ error: 'La vista previa necesita la clave del control.' });
  res.json({ inicio: INICIO, deck, problemas });
});
app.get('/api/version', (_req, res) => res.json({ inicio: INICIO }));

// Resultados para los premios. La clave va en una cabecera, no en la URL.
app.get('/control/resultados.csv', (req, res) => {
  if (!claveValida(req.get('x-clave'))) return res.status(401).type('text').send('Clave incorrecta.');
  res.set('Content-Disposition', 'attachment; filename="joinpoint-resultados.csv"');
  res.type('text/csv; charset=utf-8').send('\ufeff' + juego.resultadosCsv());
});

app.use('/pantalla', estatico('public/pantalla'));
app.use('/control', estatico('public/control'));
app.use('/', estatico('public/jugar'));

// ---------------------------------------------------------------- difusión del estado

// Agrupa los avisos de un mismo instante en un solo envío por rol.
const pendiente = { todos: false, publico: false, jugadores: new Set() };
let difusionProgramada = false;

function difundir(alcance = { tipo: 'todos' }) {
  if (alcance.tipo === 'todos') pendiente.todos = true;
  else pendiente.publico = true;
  if (alcance.jugadorId) pendiente.jugadores.add(alcance.jugadorId);
  guardarPronto();
  if (difusionProgramada) return;
  difusionProgramada = true;
  setImmediate(() => {
    difusionProgramada = false;
    const { todos, jugadores } = pendiente;
    pendiente.todos = false;
    pendiente.publico = false;
    pendiente.jugadores = new Set();

    io.to('pantalla').emit('estado', juego.vistaPantalla());
    io.to('control').emit('estado', juego.vistaControl());
    for (const s of io.of('/').sockets.values()) {
      if (s.data.rol !== 'jugador') continue;
      if (todos || (s.data.jugadorId && jugadores.has(s.data.jugadorId))) s.emit('estado', juego.vistaJugador(s.data.jugadorId));
    }
  });
}

// ---------------------------------------------------------------- Socket.IO

const responder = (ack, r) => { if (typeof ack === 'function') ack(r); };

io.on('connection', (socket) => {
  const { rol, clave } = socket.handshake.auth || {};

  if (rol === 'pantalla') {
    socket.data.rol = 'pantalla';
    socket.join('pantalla');
    socket.emit('estado', juego.vistaPantalla());
    return;
  }

  if (rol === 'control') {
    if (!claveValida(clave)) {
      socket.emit('clave-incorrecta');
      socket.disconnect(true);
      return;
    }
    socket.data.rol = 'control';
    socket.join('control');
    socket.emit('estado', juego.vistaControl());
    socket.on('accion', (msg, ack) => {
      const r = juego.accion(msg?.tipo, msg?.datos ?? {});
      responder(ack, r);
    });
    return;
  }

  // Por defecto, un celular del público.
  socket.data.rol = 'jugador';
  socket.data.jugadorId = null;
  socket.emit('estado', juego.vistaJugador(null));

  socket.on('unirse', (msg, ack) => {
    const r = juego.unirse({ apodo: msg?.apodo, token: msg?.token });
    // Un expulsado queda asociado igual: así se entera si lo readmiten.
    if (r.jugador) asociar(r.jugador.id);
    if (!r.ok) {
      responder(ack, { ok: false, error: r.error, expulsado: r.expulsado });
    } else {
      responder(ack, { ok: true, token: r.jugador.token, jugadorId: r.jugador.id, apodo: r.jugador.apodo });
    }
    if (r.jugador) socket.emit('estado', juego.vistaJugador(r.jugador.id));
  });

  function asociar(jugadorId) {
    const anterior = socket.data.jugadorId;
    if (anterior === jugadorId) return;
    if (anterior) juego.conexion(anterior, false);
    socket.data.jugadorId = jugadorId;
    juego.conexion(jugadorId, true);
  }

  socket.on('responder', (msg, ack) => {
    if (!socket.data.jugadorId) return responder(ack, { ok: false, error: 'Primero entra con un apodo.' });
    responder(ack, juego.responder(socket.data.jugadorId, { preguntaId: msg?.preguntaId, opcion: msg?.opcion }));
  });

  socket.on('disconnect', () => {
    if (socket.data.jugadorId) juego.conexion(socket.data.jugadorId, false);
  });
});

// ---------------------------------------------------------------- arranque y cierre

function cerrar() {
  if (guardadoPendiente) clearTimeout(guardadoPendiente);
  guardarAhora();
  process.exit(0);
}
process.on('SIGINT', cerrar);
process.on('SIGTERM', cerrar);

servidor.listen(PUERTO, () => {
  console.log(`JoinPoint escuchando en http://localhost:${PUERTO}`);
  console.log(`  Celulares  http://localhost:${PUERTO}/`);
  console.log(`  Pantalla   http://localhost:${PUERTO}/pantalla`);
  console.log(`  Control    http://localhost:${PUERTO}/control`);
});
