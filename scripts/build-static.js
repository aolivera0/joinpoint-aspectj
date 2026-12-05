// JoinPoint · versión estática para la carpeta del grupo (y GitHub Pages).
//
//   npm run build:static                    genera dist-static/
//   npm run build:static -- --salida RUTA   en otra carpeta (por ejemplo, la del repositorio del curso)
//
// Sale un index.html que lo lleva todo dentro (estilos, fuentes, datos y código) más la carpeta img/.
// Abre con doble clic, sin servidor. Las preguntas quedan en modo práctica: se responde y se ve
// la explicación, sin tiempo ni puntajes. Las notas de quien presenta no se incluyen.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDeck } from '../server/deck.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const iSalida = args.indexOf('--salida');
const SALIDA = path.resolve(iSalida >= 0 ? args[iSalida + 1] : path.join(RAIZ, 'dist-static'));

const leer = (...p) => fs.readFileSync(path.join(RAIZ, ...p), 'utf8');
const dataUri = (archivo, tipo) => `data:${tipo};base64,${fs.readFileSync(archivo).toString('base64')}`;

// ---------------------------------------------------------------- contenido

const { deck, problemas } = cargarDeck(path.join(RAIZ, 'contenido'));
const errores = problemas.filter((p) => p.nivel === 'error');
if (errores.length) {
  console.error(`El contenido tiene ${errores.length} errores. Corrígelos antes (npm run check):`);
  errores.slice(0, 10).forEach((p) => console.error(`  ${p.archivo}:${p.linea}  ${p.mensaje}`));
  process.exit(1);
}

// Sin notas de quien presenta ni rutas de archivos; las imágenes pasan a ser relativas.
const publico = {
  ...deck,
  secciones: deck.secciones.map(({ indice, titulo, presenta, minutos, desde, hasta }) => ({ indice, titulo, presenta, minutos, desde, hasta })),
  items: deck.items.map(({ notas, archivo, linea, ...resto }) => resto),
};
const datos = JSON.stringify(publico)
  .replaceAll('/contenido/img/', 'img/')
  .replace(/</g, '\\u003c'); // nada de «</script>» dentro del JSON

// ---------------------------------------------------------------- estilos, con las fuentes dentro

const FUENTES = {
  '/fuentes/bricolage/': 'node_modules/@fontsource/bricolage-grotesque/files/',
  '/fuentes/atkinson/': 'node_modules/@fontsource/atkinson-hyperlegible/files/',
  '/fuentes/jetbrains/': 'node_modules/@fontsource/jetbrains-mono/files/',
};
const conFuentes = (css) => css.replace(/url\("(\/fuentes\/[a-z]+\/)([^"]+)"\)/g, (_, carpeta, archivo) => {
  const ruta = path.join(RAIZ, FUENTES[carpeta], archivo);
  return `url("${dataUri(ruta, 'font/woff2')}")`;
});
const css = conFuentes(leer('public/comun/tokens.css')) + '\n' + leer('public/comun/escenario.css');

// ---------------------------------------------------------------- código: los módulos en un solo script

const LOGO = dataUri(path.join(RAIZ, 'public/comun/logo.svg'), 'image/svg+xml');
const sinModulo = (codigo) => codigo
  .replace(/^import .*$/gm, '')
  .replace(/^export (function|const|class|let) /gm, '$1 ')
  .replaceAll('/comun/logo.svg', LOGO);
const js = [
  'public/comun/escenas.js',
  'public/comun/escenario.js',
  'public/comun/vistas.js',
  'public/estatico/practica.js',
].map((f) => `// ---- ${f}\n${sinModulo(leer(f))}`).join('\n');
if (/^\s*(import|export)\s/m.test(js)) {
  console.error('Quedó un import/export en el paquete: revisa sinModulo().');
  process.exit(1);
}
const jsSeguro = `(() => {\n'use strict';\n${js}\n})();`.replace(/<\/script/gi, '<\\/script');

// ---------------------------------------------------------------- página

const sustituir = { TITULO: deck.titulo, DESCRIPCION: deck.subtitulo || deck.titulo, ICONO: LOGO, CSS: css, DATOS: datos, JS: jsSeguro };
const escHtml = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const html = leer('public/estatico/plantilla.html').replace(/\{\{([A-Z]+)\}\}/g, (_, k) => {
  if (!(k in sustituir)) throw new Error(`Falta el valor de {{${k}}}`);
  return ['TITULO', 'DESCRIPCION'].includes(k) ? escHtml(sustituir[k]) : sustituir[k];
});

fs.mkdirSync(SALIDA, { recursive: true });
fs.writeFileSync(path.join(SALIDA, 'index.html'), html);
const dirImg = path.join(RAIZ, 'contenido/img');
let imagenes = 0;
if (fs.existsSync(dirImg)) {
  fs.rmSync(path.join(SALIDA, 'img'), { recursive: true, force: true });
  fs.cpSync(dirImg, path.join(SALIDA, 'img'), { recursive: true });
  imagenes = fs.readdirSync(dirImg).length;
}
fs.writeFileSync(path.join(SALIDA, '.nojekyll'), ''); // GitHub Pages sirve los archivos tal cual

const kb = (n) => `${Math.round(n / 1024)} KB`;
const preguntas = deck.items.filter((it) => it.tipo === 'pregunta').length;
console.log(`Versión estática en ${path.relative(process.cwd(), SALIDA) || '.'}/`);
console.log(`  index.html  ${kb(Buffer.byteLength(html))} · ${deck.items.length - preguntas} diapositivas y ${preguntas} preguntas de práctica`);
if (imagenes) console.log(`  img/        ${imagenes} ${imagenes === 1 ? 'archivo' : 'archivos'}`);
console.log('Abre index.html en el navegador para revisarla.');
