// JoinPoint · servidor HTTP + Socket.IO
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUERTO = Number(process.env.PORT) || 3000;

const app = express();
const servidor = http.createServer(app);
const io = new Server(servidor);

const estatico = (carpeta) => express.static(path.join(RAIZ, carpeta), { extensions: ['html'] });

// Fuentes locales: el día de la exposición no dependemos de Google Fonts.
app.use('/fuentes/bricolage', estatico('node_modules/@fontsource/bricolage-grotesque/files'));
app.use('/fuentes/atkinson', estatico('node_modules/@fontsource/atkinson-hyperlegible/files'));
app.use('/fuentes/jetbrains', estatico('node_modules/@fontsource/jetbrains-mono/files'));

app.use('/comun', estatico('public/comun'));
app.use('/pantalla', estatico('public/pantalla'));
app.use('/control', estatico('public/control'));
app.get('/salud', (_req, res) => res.type('text').send('ok'));
app.use('/', estatico('public/jugar'));

io.on('connection', (socket) => {
  socket.emit('hola', { fase: 0 });
});

servidor.listen(PUERTO, () => {
  console.log(`JoinPoint escuchando en http://localhost:${PUERTO}`);
  console.log(`  Celulares  http://localhost:${PUERTO}/`);
  console.log(`  Pantalla   http://localhost:${PUERTO}/pantalla`);
  console.log(`  Control    http://localhost:${PUERTO}/control`);
});
