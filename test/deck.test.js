import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { leerSeccion, partirDiapositivas, leerInfoBloque, cargarDeck } from '../server/deck.js';
import { colorear, dividirLineas } from '../server/aspectj.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CABECERA = '---\nseccion: Prueba\npresenta: Ana\nminutos: 5\n---\n';
const leer = (cuerpo) => leerSeccion(CABECERA + cuerpo, 'prueba.md');
const errores = (r) => r.problemas.filter((p) => p.nivel === 'error');

test('el contenido de ejemplo no tiene errores', () => {
  const { deck, problemas } = cargarDeck(path.join(RAIZ, 'contenido'));
  assert.deepEqual(problemas.filter((p) => p.nivel === 'error'), []);
  assert.equal(deck.secciones.length, 5);
  assert.ok(deck.totalPreguntas > 0);
});

test('una pregunta puede ir en medio de una sección', () => {
  const r = leer('# Sección\n---\n## Antes\n---\n:::pregunta\n¿Cuál?\n- [x] a\n- [ ] b\n> Porque.\n:::\n---\n## Después\n---\n:::pregunta\n¿Otra?\n- [ ] a\n- [x] b\n> Porque.\n:::\n---\n## Fin\n');
  assert.deepEqual(errores(r), []);
  assert.deepEqual(r.items.map((i) => i.tipo), ['diapositiva', 'diapositiva', 'pregunta', 'diapositiva', 'pregunta', 'diapositiva']);
});

test('las preguntas se numeran en orden a lo largo de todas las secciones', () => {
  const { deck } = cargarDeck(path.join(RAIZ, 'contenido'));
  const numeros = deck.items.filter((i) => i.tipo === 'pregunta' && i.numero).map((i) => i.numero);
  assert.deepEqual(numeros, numeros.map((_, k) => k + 1));
  for (const s of deck.secciones) {
    for (const it of deck.items.slice(s.desde, s.hasta + 1)) assert.equal(it.seccion, s.indice);
  }
});

test('«---» dentro de un bloque de código no separa diapositivas', () => {
  const trozos = partirDiapositivas('# A\n---\n```\n---\n```\n---\n# C', 1);
  assert.equal(trozos.length, 3);
  assert.equal(trozos[1].linea, 3);
  assert.equal(trozos[2].linea, 7);
});

test('pasos de código', () => {
  assert.deepEqual(leerInfoBloque('aspectj {1|2-4|6,8}'), { lenguaje: 'aspectj', pasos: [[1], [2, 3, 4], [6, 8]], problemaPasos: null });
  assert.deepEqual(leerInfoBloque('java').pasos, []);
  assert.ok(leerInfoBloque('java {a}').problemaPasos);
});

test('diapositiva con título, layout, notas y pasos', () => {
  const r = leer('\n<!-- layout: codigo-dividido -->\n## Título\n\n- uno\n\n```aspectj {1|2}\nA\nB\n```\n\nNotas: decir algo\n');
  assert.deepEqual(errores(r), []);
  const [d] = r.items;
  assert.equal(d.layout, 'codigo-dividido');
  assert.equal(d.titulo, 'Título');
  assert.equal(d.pasos, 2);
  assert.match(d.notas, /decir algo/);
  assert.doesNotMatch(d.cuerpo, /Notas/);
  assert.equal(d.linea, 7);
});

test('una diapositiva con solo un # es separador de sección', () => {
  const r = leer('# Sección\n');
  assert.equal(r.items[0].layout, 'seccion');
});

test('pregunta completa', () => {
  const r = leer(':::pregunta tiempo=30 puntos=doble\n¿Cuál?\n\n```aspectj\nbefore(): x() {}\n```\n\n- [ ] `a`\n- [x] b\n- [ ] c\n\n> Porque sí.\n:::\n');
  assert.deepEqual(r.problemas, []);
  const [p] = r.items;
  assert.equal(p.tipo, 'pregunta');
  assert.equal(p.tiempo, 30);
  assert.equal(p.puntos, 'doble');
  assert.equal(p.correcta, 1);
  assert.deepEqual(p.opciones.map((o) => o.texto), ['a', 'b', 'c']);
  assert.equal(p.opciones[0].html, '<code>a</code>');
  assert.match(p.codigo, /hljs-aspectj/);
  assert.equal(p.enunciadoTexto, '¿Cuál?');
  assert.equal(p.explicacion, 'Porque sí.');
});

test('una pregunta con finales de línea Windows reconoce sus opciones', () => {
  const fuente = `${CABECERA}:::pregunta tiempo=20\r\n¿Cuántas clases hay que modificar?\r\n\r\n- [x] Ninguna\r\n- [ ] Solo Cuenta\r\n\r\n> El aspecto se teje desde afuera.\r\n:::\r\n`;
  const r = leerSeccion(fuente, 'prueba.md');
  assert.deepEqual(errores(r), []);
  assert.equal(r.items[0].opciones.length, 2);
  assert.equal(r.items[0].correcta, 0);
});

test('la pregunta sin puntos puede no tener correcta', () => {
  const r = leer(':::pregunta puntos=sin\n¿Te gusta Java?\n- [ ] Sí\n- [ ] No\n:::\n');
  assert.deepEqual(errores(r), []);
  assert.equal(r.items[0].correcta, null);
});

test('errores de pregunta con su línea', () => {
  const r = leer('\n:::pregunta tiempo=5\n¿Cuál?\n- [ ] a\n- [ ] b\n- [ ] c\n- [ ] d\n- [ ] una opción larguísima que no cabe en el botón\n:::\ntexto suelto\n');
  const msgs = errores(r).map((p) => `${p.linea} ${p.mensaje}`);
  assert.ok(msgs.some((m) => m.startsWith('7 tiempo=5')), msgs.join('\n'));
  assert.ok(msgs.some((m) => /5 opciones/.test(m)));
  assert.ok(msgs.some((m) => /exactamente una opción correcta/.test(m)));
  assert.ok(msgs.some((m) => m.startsWith('13 ') && /caracteres/.test(m)));
  assert.ok(msgs.some((m) => m.startsWith('15 ') && /después del/.test(m)));
});

test('falta el cierre de la pregunta', () => {
  const r = leer(':::pregunta\n¿Cuál?\n- [x] a\n- [ ] b\n');
  assert.ok(errores(r).some((p) => /Falta la línea «:::»/.test(p.mensaje)));
});

test('límites de diapositiva', () => {
  const largo = 'x'.repeat(70);
  const r = leer(`<!-- layout: inventado -->\n## T\n\n- 1\n- 2\n- 3\n- 4\n- 5\n- 6\n- 7\n\n\`\`\`java {1|9}\n${largo}\n\`\`\`\n`);
  const msgs = errores(r).map((p) => `${p.linea} ${p.mensaje}`);
  assert.ok(msgs.some((m) => m.startsWith('6 Layout «inventado»')), msgs.join('\n'));
  assert.ok(msgs.some((m) => /7 viñetas/.test(m)));
  assert.ok(msgs.some((m) => m.startsWith('18 ') && /70 caracteres/.test(m)));
  assert.ok(msgs.some((m) => /líneas que no existen: 9/.test(m)));
});

test('comparación admite dos columnas y una tercera fila a ancho completo', () => {
  const ok = leer('<!-- layout: comparacion -->\n## T\n### A\n```java\nx\n```\n### B\n```aspectj\ny\n```\n');
  assert.deepEqual(errores(ok), []);
  assert.equal(ok.items[0].columnas.length, 2);
  const conPie = leer('<!-- layout: comparacion -->\n## T\n### A\njava\n### B\naspectj\n### Resultado\n```salida\nok\n```\n');
  assert.deepEqual(errores(conPie), []);
  assert.equal(conPie.items[0].columnas.length, 3);
  const mal = leer('<!-- layout: comparacion -->\n## T\n### A\ntexto\n');
  assert.ok(errores(mal).some((p) => /dos columnas/.test(p.mensaje)));
});

test('cabecera incompleta', () => {
  const r = leerSeccion('---\nseccion: X\n---\n# Hola\n', 'x.md');
  assert.ok(errores(r).some((p) => /presenta/.test(p.mensaje)));
  assert.ok(errores(r).some((p) => /minutos/.test(p.mensaje)));
});

test('resaltado de AspectJ', () => {
  const [linea] = colorear('pointcut p(): execution(* A.b(..)) && this(c);', 'aspectj');
  assert.match(linea, /<span class="hljs-aspectj">pointcut<\/span>/);
  assert.match(linea, /<span class="hljs-aspectj">execution<\/span>/);
  assert.match(linea, /<span class="hljs-aspectj">this<\/span>/);
  const [metodo] = colorear('x = mapa.get(k);', 'aspectj');
  assert.doesNotMatch(metodo, /hljs-aspectj/);
});

test('las líneas cortadas cierran sus etiquetas', () => {
  const lineas = dividirLineas('<span class="a">uno\ndos</span> tres');
  assert.deepEqual(lineas, ['<span class="a">uno</span>', '<span class="a">dos</span> tres']);
});
