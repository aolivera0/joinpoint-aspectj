// Prueba de punta a punta: servidor real, sockets reales.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { io } from 'socket.io-client';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUERTO = 3900 + Math.floor(Math.random() * 90);
const URL = `http://localhost:${PUERTO}`;
const DIR_DATOS = fs.mkdtempSync(path.join(os.tmpdir(), 'joinpoint-'));
const CLAVE = 'clave-de-prueba';
let proceso;
const sockets = [];

function arrancar() {
  return new Promise((resolve, reject) => {
    proceso = spawn(process.execPath, [path.join(RAIZ, 'server/index.js')], {
      env: { ...process.env, PORT: String(PUERTO), DIR_DATOS, CONTROL_KEY: CLAVE, NODE_ENV: 'test' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    proceso.stdout.on('data', (d) => { if (String(d).includes('escuchando')) resolve(); });
    proceso.on('exit', (c) => reject(new Error(`El servidor terminó con código ${c}`)));
  });
}
function detener() {
  return new Promise((resolve) => {
    proceso.removeAllListeners('exit');
    proceso.on('exit', resolve);
    proceso.kill('SIGTERM');
  });
}

function conectar(auth) {
  const s = io(URL, { auth, transports: ['websocket'], forceNew: true, reconnection: false });
  sockets.push(s);
  s.ultimo = null;
  s.on('estado', (v) => { s.ultimo = v; });
  return s;
}
const emitir = (s, evento, datos) => new Promise((r) => s.emit(evento, datos, r));
/** Espera a que el último estado recibido cumpla una condición. */
async function esperar(s, cond, ms = 3000) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    if (s.ultimo && cond(s.ultimo)) return s.ultimo;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error(`Estado no alcanzado; último: ${JSON.stringify(s.ultimo)?.slice(0, 300)}`);
}

before(arrancar);
after(async () => {
  sockets.forEach((s) => s.close());
  await detener();
  fs.rmSync(DIR_DATOS, { recursive: true, force: true });
});

test('rutas HTTP', async () => {
  for (const ruta of ['/', '/pantalla/', '/control/', '/comun/tokens.css', '/contenido/img/tejido.svg']) {
    assert.equal((await fetch(URL + ruta)).status, 200, ruta);
  }
  assert.equal(await (await fetch(URL + '/salud')).text(), 'ok');
  assert.equal((await fetch(URL + '/control/resultados.csv')).status, 401);
});

test('el control rechaza una clave incorrecta', async () => {
  const s = conectar({ rol: 'control', clave: 'mala' });
  await new Promise((r) => s.on('clave-incorrecta', r));
});

test('partida por sockets: unirse, responder, revelar, CSV y recuperación', async () => {
  const control = conectar({ rol: 'control', clave: CLAVE });
  const pantalla = conectar({ rol: 'pantalla' });
  await esperar(control, (v) => v.fase === 'lobby');

  const ana = conectar({ rol: 'jugador' });
  const beto = conectar({ rol: 'jugador' });
  await esperar(ana, (v) => v.rol === 'jugador');
  const ra = await emitir(ana, 'unirse', { apodo: 'Ana' });
  assert.ok(ra.ok, ra.error);
  assert.equal((await emitir(beto, 'unirse', { apodo: 'ana' })).ok, false);
  assert.ok((await emitir(beto, 'unirse', { apodo: 'Beto' })).ok);
  await esperar(pantalla, (v) => v.lobby?.apodos.length === 2);

  // Del lobby a la primera pregunta (la de calentamiento) y luego a la primera con puntos.
  const items = (await esperar(control, (v) => v.indiceItems)).indiceItems;
  const primera = items.find((i) => i.tipo === 'pregunta' && i.numero === 1);
  assert.ok((await emitir(control, 'accion', { tipo: 'siguiente' })).ok);
  assert.ok((await emitir(control, 'accion', { tipo: 'ir', datos: { indice: primera.indice } })).ok);
  assert.ok((await emitir(control, 'accion', { tipo: 'lanzar' })).ok);
  await esperar(ana, (v) => v.fase === 'lectura' && v.pregunta?.enunciado);
  const abierta = await esperar(ana, (v) => v.fase === 'respuesta', 6000);
  assert.equal(abierta.pregunta.correcta, null);
  const correcta = control.ultimo.pregunta.correcta;

  assert.deepEqual(await emitir(ana, 'responder', { preguntaId: abierta.pregunta.id, opcion: correcta }), { ok: true });
  await esperar(control, (v) => v.conteo.respondieron === 1);
  await emitir(beto, 'responder', { preguntaId: abierta.pregunta.id, opcion: (correcta + 1) % 2 });
  const fin = await esperar(ana, (v) => v.fase === 'revelacion'); // todos respondieron: cierra solo
  assert.equal(fin.pregunta.resultado.acerto, true);
  assert.ok(fin.yo.puntos > 900);
  await esperar(pantalla, (v) => v.fase === 'revelacion' && v.pregunta.distribucion);

  const bytes = Buffer.from(await (await fetch(URL + '/control/resultados.csv', { headers: { 'x-clave': CLAVE } })).arrayBuffer());
  assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf]); // BOM para que Excel lea las tildes
  const csv = bytes.subarray(3).toString('utf8');
  assert.match(csv, /^posicion,apodo,puntos/);
  assert.match(csv, /\n1,Ana,\d{3,4},1,/);

  // Reinicio del servidor: la partida sigue y Ana vuelve con su token.
  sockets.forEach((s) => s.close());
  await detener();
  await arrancar();
  const ana2 = conectar({ rol: 'jugador' });
  const r = await emitir(ana2, 'unirse', { token: ra.token });
  assert.ok(r.ok, r.error);
  const v = await esperar(ana2, (x) => x.yo);
  assert.equal(v.yo.apodo, 'Ana');
  assert.equal(v.yo.puntos, fin.yo.puntos);
  assert.equal(v.fase, 'revelacion');
});

test('un expulsado que vuelve a entrar se entera si lo readmiten', async () => {
  const control = conectar({ rol: 'control', clave: CLAVE });
  await esperar(control, (v) => v.jugadores);
  const caro = conectar({ rol: 'jugador' });
  const rc = await emitir(caro, 'unirse', { apodo: 'Caro' });
  assert.ok(rc.ok, rc.error);
  assert.ok((await emitir(control, 'accion', { tipo: 'expulsar', datos: { jugadorId: rc.jugadorId } })).ok);
  await esperar(caro, (v) => v.yo?.expulsado);

  // Recarga la página: el token se rechaza, pero el celular sigue recibiendo su estado.
  caro.close();
  const caro2 = conectar({ rol: 'jugador' });
  const r = await emitir(caro2, 'unirse', { token: rc.token });
  assert.equal(r.ok, false);
  assert.equal(r.expulsado, true);
  assert.equal(r.token, undefined);
  await esperar(caro2, (v) => v.yo?.expulsado === true);
  assert.ok((await emitir(control, 'accion', { tipo: 'readmitir', datos: { jugadorId: rc.jugadorId } })).ok);
  await esperar(caro2, (v) => v.yo && !v.yo.expulsado);
  assert.equal((await emitir(caro2, 'unirse', { token: rc.token })).ok, true);
});
