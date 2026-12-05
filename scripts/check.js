// npm run check · revisa el contenido y muestra cada problema con archivo y línea.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDeck } from '../server/deck.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.resolve(process.argv[2] || path.join(RAIZ, 'contenido'));
const color = process.stdout.isTTY && !process.env.NO_COLOR;
const c = (cod, s) => (color ? `\x1b[${cod}m${s}\x1b[0m` : s);

const { deck, problemas } = cargarDeck(dir);
const rel = path.relative(process.cwd(), dir) || '.';

console.log(c('1', `\n${deck.titulo}`) + c('2', `  ·  ${rel}/`));
console.log(c('2', '─'.repeat(64)));
for (const s of deck.secciones) {
  const items = deck.items.slice(s.desde, s.hasta + 1);
  const diapos = items.filter((i) => i.tipo === 'diapositiva').length;
  const preg = items.filter((i) => i.tipo === 'pregunta').length;
  console.log(
    `${s.archivo.padEnd(26)} ${String(s.minutos).padStart(2)} min  ${String(diapos).padStart(2)} diapositivas  ${preg} ${preg === 1 ? 'pregunta ' : 'preguntas'}  ${c('2', s.presenta)}`,
  );
}
const minutos = deck.secciones.reduce((a, s) => a + s.minutos, 0);
console.log(c('2', '─'.repeat(64)));
console.log(`${'Total'.padEnd(26)} ${String(minutos).padStart(2)} min  ${String(deck.items.filter((i) => i.tipo === 'diapositiva').length).padStart(2)} diapositivas  ${deck.totalPreguntas} con puntos (de ${deck.duracionMin} min)\n`);

const orden = (a, b) => a.archivo.localeCompare(b.archivo) || a.linea - b.linea;
const errores = problemas.filter((p) => p.nivel === 'error').sort(orden);
const avisos = problemas.filter((p) => p.nivel === 'aviso').sort(orden);
for (const p of [...errores, ...avisos]) {
  const donde = `${rel}/${p.archivo}:${p.linea}`;
  const etiqueta = p.nivel === 'error' ? c('31;1', 'error') : c('33', 'aviso');
  const [primera, ...resto] = p.mensaje.split('\n');
  console.log(`${donde}  ${etiqueta}  ${primera}`);
  for (const l of resto) console.log(' '.repeat(donde.length + 9) + c('2', l));
}

if (errores.length) {
  console.log(c('31;1', `\n${errores.length} ${errores.length === 1 ? 'error' : 'errores'}`) + (avisos.length ? `, ${avisos.length} ${avisos.length === 1 ? 'aviso' : 'avisos'}` : '') + '. Corrígelos antes de presentar.\n');
  process.exitCode = 1;
} else {
  console.log(c('32;1', 'Todo bien.') + (avisos.length ? ` ${avisos.length} ${avisos.length === 1 ? 'aviso' : 'avisos'} para revisar.` : '') + '\n');
}
