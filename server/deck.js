// JoinPoint · lector de contenido
// deck.yml + un .md por sección  →  { deck, problemas }
//
// deck.items es la lista plana que recorre la presentación: diapositivas y preguntas.
// problemas es una lista de { archivo, linea, nivel: 'error' | 'aviso', mensaje }.
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import matter from 'gray-matter';
import MarkdownIt from 'markdown-it';
import { colorear } from './aspectj.js';

export const LAYOUTS = ['portada', 'seccion', 'texto', 'codigo', 'codigo-dividido', 'comparacion', 'imagen', 'cierre'];
export const LIMITES = {
  vinetas: 6,
  lineasCodigo: 14,
  anchoCodigo: 64,
  enunciado: 120,
  opcion: 40,
  explicacion: 160,
  tiempoMin: 10,
  tiempoMax: 60,
};
const PUNTOS = ['normal', 'doble', 'sin'];
const DISENOS = ['normal', 'lateral'];

// ---------------------------------------------------------------- Markdown

function crearMarkdown() {
  const md = new MarkdownIt({ html: true, linkify: false, typographer: false });

  md.renderer.rules.fence = (tokens, idx, _opts, env) => {
    const t = tokens[idx];
    const { lenguaje, pasos, problemaPasos } = leerInfoBloque(t.info);
    const codigo = t.content.replace(/\n$/, '');
    const bloque = { lenguaje, pasos, lineas: codigo.split('\n'), linea: t.map ? t.map[0] : 0, problemaPasos };
    env.bloques?.push(bloque);
    return htmlBloque(codigo, lenguaje, pasos);
  };

  const imagenOriginal = md.renderer.rules.image;
  md.renderer.rules.image = (tokens, idx, opts, env, self) => {
    const t = tokens[idx];
    const src = t.attrGet('src') || '';
    if (!/^(https?:|\/|data:)/i.test(src)) {
      const limpio = src.replace(/^\.\//, '');
      t.attrSet('src', '/contenido/' + limpio);
      env.imagenes?.push(limpio);
    }
    return imagenOriginal(tokens, idx, opts, env, self);
  };
  return md;
}

const md = crearMarkdown();

/** "aspectj {1|2-4|6}" → { lenguaje: 'aspectj', pasos: [[1],[2,3,4],[6]] } */
export function leerInfoBloque(info = '') {
  const lenguaje = (info.trim().split(/\s+/)[0] || '').toLowerCase();
  const m = info.match(/\{([^}]*)\}/);
  if (!m) return { lenguaje, pasos: [] };
  const pasos = [];
  let problemaPasos = null;
  for (const grupo of m[1].split('|')) {
    const lineas = [];
    for (const parte of grupo.split(',').map((s) => s.trim()).filter(Boolean)) {
      const r = parte.match(/^(\d+)(?:-(\d+))?$/);
      if (!r) { problemaPasos = `No entiendo «${parte}» en los pasos {${m[1]}}. Usa números y rangos: {1|2-4|6,8}`; continue; }
      const a = Number(r[1]);
      const b = r[2] ? Number(r[2]) : a;
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) lineas.push(i);
    }
    pasos.push(lineas);
  }
  return { lenguaje, pasos, problemaPasos };
}

function htmlBloque(codigo, lenguaje, pasos = []) {
  const lineas = colorear(codigo, lenguaje)
    .map((l) => (lenguaje === 'salida' && l.startsWith('$ ') ? `<span class="prompt">$</span>${l.slice(1)}` : l))
    .map((l, i) => `<span class="ln" data-n="${i + 1}">${l || ' '}</span>`)
    .join('');
  const clase = lenguaje === 'salida' ? 'bloque-codigo salida' : 'bloque-codigo';
  const datosPasos = pasos.length ? ` data-pasos="${escaparAtributo(JSON.stringify(pasos))}"` : '';
  return `<div class="${clase}" data-lenguaje="${escaparAtributo(lenguaje)}"${datosPasos}><pre><code>${lineas}</code></pre></div>\n`;
}

const escaparAtributo = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Texto visible de un fragmento HTML (para medir longitudes y para el celular). */
export function aTexto(html) {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function renderizar(fuente) {
  const env = { bloques: [], imagenes: [] };
  const tokens = md.parse(fuente, env);
  const html = md.renderer.render(tokens, md.options, env);
  const vinetas = tokens.filter((t) => t.type === 'list_item_open' && t.level === 1).length;
  return { html, env, vinetas };
}

// ---------------------------------------------------------------- Utilidades de líneas

/** Recorre líneas sabiendo si cada una está dentro de un bloque ``` o ~~~. */
function marcarCercas(lineas) {
  let cerca = null;
  return lineas.map((texto) => {
    const m = texto.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (!cerca && m) { cerca = m[1]; return { texto, dentro: true, borde: true }; }
    if (cerca) {
      const cierra = new RegExp(`^\\s{0,3}${cerca[0] === '`' ? '`' : '~'}{${cerca.length},}\\s*$`).test(texto);
      if (cierra) cerca = null;
      return { texto, dentro: true, borde: cierra };
    }
    return { texto, dentro: false, borde: false };
  });
}

/** Parte el cuerpo de un .md en diapositivas por las líneas «---» fuera de bloques de código. */
export function partirDiapositivas(cuerpo, primeraLinea = 1) {
  const trozos = [];
  let actual = { linea: primeraLinea, lineas: [] };
  marcarCercas(cuerpo.split('\n')).forEach(({ texto, dentro }, i) => {
    if (!dentro && /^---\s*$/.test(texto)) {
      trozos.push(actual);
      actual = { linea: primeraLinea + i + 1, lineas: [] };
    } else {
      actual.lineas.push(texto);
    }
  });
  trozos.push(actual);
  return trozos;
}

/** Quita líneas vacías al principio y al final, ajustando el número de línea. */
function recortar(trozo) {
  let { linea, lineas } = trozo;
  lineas = [...lineas];
  while (lineas.length && !lineas[0].trim()) { lineas.shift(); linea++; }
  while (lineas.length && !lineas[lineas.length - 1].trim()) lineas.pop();
  return { linea, lineas };
}

// ---------------------------------------------------------------- Lector de una sección

/**
 * Lee el texto de un archivo de sección.
 * Devuelve { seccion: {titulo, presenta, minutos}, items, problemas }.
 */
export function leerSeccion(texto, archivo, opciones = {}) {
  const { tiempoPorDefecto = 20, dirContenido = null } = opciones;
  const problemas = [];
  const problema = (linea, nivel, mensaje) => problemas.push({ archivo, linea, nivel, mensaje });

  texto = texto.replace(/\r\n?/g, '\n');
  let fm;
  try {
    fm = matter(texto);
  } catch (e) {
    problema(1, 'error', `La cabecera (entre los dos primeros ---) no es YAML válido: ${e.reason || e.message}`);
    return { seccion: { titulo: archivo, presenta: '', minutos: 0 }, items: [], problemas };
  }
  const datos = fm.data || {};
  const lineaCuerpo = texto.slice(0, texto.length - fm.content.length).split('\n').length;

  if (!fm.matter) problema(1, 'error', 'Falta la cabecera de la sección. Empieza el archivo con:\n---\nseccion: Nombre\npresenta: Tu nombre\nminutos: 6\n---');
  else {
    if (!datos.seccion) problema(1, 'error', 'La cabecera necesita «seccion:» (el nombre de la sección).');
    if (!datos.presenta) problema(1, 'error', 'La cabecera necesita «presenta:» (quién presenta esta sección).');
    if (!(Number(datos.minutos) > 0)) problema(1, 'error', 'La cabecera necesita «minutos:» con un número mayor que 0.');
  }

  const seccion = {
    titulo: String(datos.seccion || archivo),
    presenta: String(datos.presenta || ''),
    minutos: Number(datos.minutos) || 0,
  };

  const items = [];
  for (const crudo of partirDiapositivas(fm.content, lineaCuerpo)) {
    const trozo = recortar(crudo);
    if (!trozo.lineas.length) {
      problema(crudo.linea, 'aviso', 'Diapositiva vacía (dos «---» seguidos). Se ignora.');
      continue;
    }
    const primera = trozo.lineas.find((l) => l.trim());
    if (/^:::\s*pregunta\b/i.test(primera.trim())) {
      const p = leerPregunta(trozo, { tiempoPorDefecto, problema });
      if (p) items.push(p);
    } else {
      items.push(leerDiapositiva(trozo, { problema, dirContenido }));
    }
  }
  if (!items.length) problema(lineaCuerpo, 'error', 'La sección no tiene diapositivas.');
  return { seccion, items, problemas };
}

function separarNotas(lineas) {
  const marcadas = marcarCercas(lineas);
  const i = marcadas.findIndex(({ texto, dentro }) => !dentro && /^Notas:/i.test(texto));
  if (i < 0) return { lineas, notas: '' };
  const notas = [lineas[i].replace(/^Notas:\s*/i, ''), ...lineas.slice(i + 1)].join('\n').trim();
  return { lineas: lineas.slice(0, i), notas: notas ? md.render(notas) : '' };
}

function leerDiapositiva(trozo, { problema, dirContenido }) {
  const L = (rel) => trozo.linea + rel; // línea absoluta desde índice relativo
  let lineas = [...trozo.lineas];

  // Layout
  let layout = null;
  const iLayout = lineas.findIndex((l) => /^\s*<!--\s*layout\s*:/i.test(l));
  if (iLayout >= 0) {
    const m = lineas[iLayout].match(/<!--\s*layout\s*:\s*([\w-]+)\s*-->/i);
    layout = m ? m[1].toLowerCase() : '';
    if (!LAYOUTS.includes(layout)) {
      problema(L(iLayout), 'error', `Layout «${layout}» no existe. Usa uno de: ${LAYOUTS.join(', ')}.`);
      layout = 'texto';
    }
    lineas[iLayout] = '';
  }

  // Notas del presentador
  const sep = separarNotas(lineas);
  lineas = sep.lineas;

  // Título: el primer # o ## fuera de bloques de código
  let titulo = '';
  const marcadas = marcarCercas(lineas);
  const iTitulo = marcadas.findIndex(({ texto, dentro }) => !dentro && /^#{1,2}\s+\S/.test(texto));
  if (iTitulo >= 0) {
    titulo = md.renderInline(lineas[iTitulo].replace(/^#{1,2}\s+/, '').trim());
    lineas[iTitulo] = '';
  }

  // Si la diapositiva solo tiene un título #, se trata como separador de sección.
  const restoVacio = lineas.every((l) => !l.trim());
  if (!layout) layout = restoVacio && iTitulo >= 0 && /^#\s/.test(trozo.lineas[iTitulo] || '') ? 'seccion' : 'texto';

  const d = { tipo: 'diapositiva', layout, titulo, cuerpo: '', notas: sep.notas, pasos: 1, linea: trozo.linea };
  const bloques = [];
  const imagenes = [];
  let vinetas = 0;

  if (layout === 'comparacion') {
    // Dos columnas o dos columnas con una tercera fila a ancho completo.
    const cols = [];
    let intro = [];
    let actual = null;
    marcarCercas(lineas).forEach(({ texto, dentro }, i) => {
      if (!dentro && /^###\s+\S/.test(texto)) {
        actual = { titulo: md.renderInline(texto.replace(/^###\s+/, '').trim()), lineas: [], desde: i };
        cols.push(actual);
      } else if (actual) actual.lineas.push(texto);
      else intro.push(texto);
    });
    if (cols.length !== 2 && cols.length !== 3) problema(trozo.linea, 'error', `El layout «comparacion» necesita dos columnas, o una tercera fila a ancho completo; cada bloque empieza con «### Título». Encontré ${cols.length}.`);
    d.cuerpo = intro.join('\n').trim() ? renderizar(intro.join('\n')).html : '';
    d.columnas = cols.map((c) => {
      const r = renderizar(c.lineas.join('\n'));
      r.env.bloques.forEach((b) => { b.linea += c.desde + 1; });
      bloques.push(...r.env.bloques);
      imagenes.push(...r.env.imagenes);
      vinetas = Math.max(vinetas, r.vinetas);
      return { titulo: c.titulo, html: r.html };
    });
  } else {
    const r = renderizar(lineas.join('\n'));
    d.cuerpo = r.html;
    bloques.push(...r.env.bloques);
    imagenes.push(...r.env.imagenes);
    vinetas = r.vinetas;
  }

  // Validaciones
  if (vinetas > LIMITES.vinetas) problema(trozo.linea, 'error', `Hay ${vinetas} viñetas; el máximo por diapositiva es ${LIMITES.vinetas}.`);
  for (const b of bloques) {
    const inicio = L(b.linea);
    if (b.problemaPasos) problema(inicio, 'error', b.problemaPasos);
    if (b.lineas.length > LIMITES.lineasCodigo) problema(inicio, 'error', `El bloque de código tiene ${b.lineas.length} líneas; el máximo es ${LIMITES.lineasCodigo}.`);
    b.lineas.forEach((l, i) => {
      if (l.length > LIMITES.anchoCodigo) problema(inicio + 1 + i, 'error', `Línea de código de ${l.length} caracteres; el máximo es ${LIMITES.anchoCodigo}.`);
    });
    const fuera = b.pasos.flat().filter((n) => n < 1 || n > b.lineas.length);
    if (fuera.length) problema(inicio, 'error', `Los pasos mencionan líneas que no existen: ${[...new Set(fuera)].join(', ')} (el bloque tiene ${b.lineas.length}).`);
    d.pasos = Math.max(d.pasos, b.pasos.length || 1);
  }
  if ((layout === 'codigo' || layout === 'codigo-dividido') && !bloques.length) problema(trozo.linea, 'error', `El layout «${layout}» necesita un bloque de código.`);
  if (layout === 'imagen' && !imagenes.length && !/<img\b/i.test(d.cuerpo)) problema(trozo.linea, 'error', 'El layout «imagen» necesita una imagen: ![descripción](img/archivo.png)');
  if (dirContenido) {
    for (const img of imagenes) {
      if (!fs.existsSync(path.join(dirContenido, img))) problema(trozo.linea, 'error', `No existe la imagen «${img}» en contenido/.`);
    }
  }
  if (!titulo && !['portada', 'imagen', 'codigo'].includes(layout)) problema(trozo.linea, 'aviso', 'La diapositiva no tiene título (# o ##).');
  return d;
}

function leerPregunta(trozo, { tiempoPorDefecto, problema }) {
  const L = (rel) => trozo.linea + rel;
  const lineas = trozo.lineas;
  const iAbre = lineas.findIndex((l) => l.trim());
  const atributosTexto = lineas[iAbre].trim().replace(/^:::\s*pregunta/i, '');

  // Atributos: tiempo=20 puntos=doble diseno=lateral
  const attrs = {};
  for (const m of atributosTexto.matchAll(/(\w+)\s*=\s*("[^"]*"|\S+)/g)) attrs[m[1].toLowerCase()] = m[2].replace(/^"|"$/g, '');
  for (const k of Object.keys(attrs)) if (!['tiempo', 'puntos', 'diseno'].includes(k)) problema(L(iAbre), 'aviso', `Atributo «${k}» desconocido; se ignora. Los válidos son tiempo, puntos y diseno.`);

  let tiempo = tiempoPorDefecto;
  if (attrs.tiempo !== undefined) {
    tiempo = Number(attrs.tiempo);
    if (!Number.isInteger(tiempo) || tiempo < LIMITES.tiempoMin || tiempo > LIMITES.tiempoMax) {
      problema(L(iAbre), 'error', `tiempo=${attrs.tiempo} no es válido: usa un número entero de ${LIMITES.tiempoMin} a ${LIMITES.tiempoMax} segundos.`);
      tiempo = tiempoPorDefecto;
    }
  }
  let puntos = (attrs.puntos || 'normal').toLowerCase();
  if (!PUNTOS.includes(puntos)) {
    problema(L(iAbre), 'error', `puntos=${attrs.puntos} no es válido: usa puntos=doble o puntos=sin.`);
    puntos = 'normal';
  }
  let diseno = (attrs.diseno || 'normal').toLowerCase();
  if (!DISENOS.includes(diseno)) {
    problema(L(iAbre), 'error', `diseno=${attrs.diseno} no es válido: usa diseno=lateral (enunciado a la izquierda y opciones a la derecha).`);
    diseno = 'normal';
  }

  // Cierre :::
  const marcadas = marcarCercas(lineas);
  const iCierra = marcadas.findIndex(({ texto, dentro }, i) => i > iAbre && !dentro && /^:::\s*$/.test(texto));
  if (iCierra < 0) problema(L(iAbre), 'error', 'Falta la línea «:::» que cierra la pregunta.');
  const fin = iCierra < 0 ? lineas.length : iCierra;
  if (iCierra >= 0 && lineas.slice(iCierra + 1).some((l) => l.trim())) {
    problema(L(iCierra + 1), 'error', 'Hay contenido después del «:::» de cierre. Una pregunta va sola en su diapositiva: sepárala con «---».');
  }

  // Interior
  const interior = lineas.slice(iAbre + 1, fin);
  const { lineas: sinNotas, notas } = separarNotas(interior);
  const opciones = [];
  const explicacion = [];
  const enunciado = [];
  const codigos = [];
  let codigoActual = null;
  marcarCercas(sinNotas).forEach(({ texto, dentro, borde }, i) => {
    const abs = L(iAbre + 1 + i);
    if (dentro) {
      if (!codigoActual) { codigoActual = { info: texto.trim().replace(/^(`{3,}|~{3,})/, ''), lineas: [], linea: abs }; return; }
      if (borde) { codigos.push(codigoActual); codigoActual = null; return; }
      codigoActual.lineas.push(texto);
      return;
    }
    const op = texto.match(/^\s*[-*+]\s+\[( |x|X)\]\s+(.*)$/);
    if (op) { opciones.push({ correcta: op[1] !== ' ', fuente: op[2].trim(), linea: abs }); return; }
    const ex = texto.match(/^\s*>\s?(.*)$/);
    if (ex) { explicacion.push(ex[1]); return; }
    if (/^\s*[-*+]\s+\S/.test(texto)) problema(abs, 'error', 'Las opciones se escriben «- [ ] texto» o «- [x] texto» (la x marca la correcta).');
    enunciado.push(texto);
  });
  if (codigoActual) codigos.push(codigoActual);

  const enunciadoHtml = md.render(enunciado.join('\n').trim());
  const enunciadoTexto = aTexto(enunciadoHtml);
  if (!enunciadoTexto) problema(L(iAbre), 'error', 'La pregunta no tiene enunciado.');
  else if (enunciadoTexto.length > LIMITES.enunciado) problema(L(iAbre + 1), 'error', `El enunciado tiene ${enunciadoTexto.length} caracteres; el máximo es ${LIMITES.enunciado}.`);

  if (codigos.length > 1) problema(codigos[1].linea, 'error', 'Una pregunta admite un solo bloque de código.');
  let codigo = null;
  if (codigos.length) {
    const c = codigos[0];
    const lenguaje = (c.info.split(/\s+/)[0] || '').toLowerCase();
    if (c.lineas.length > 8) problema(c.linea, 'error', `El código de una pregunta tiene ${c.lineas.length} líneas; el máximo es 8.`);
    c.lineas.forEach((l, i) => {
      if (l.length > LIMITES.anchoCodigo) problema(c.linea + 1 + i, 'error', `Línea de código de ${l.length} caracteres; el máximo es ${LIMITES.anchoCodigo}.`);
    });
    codigo = htmlBloque(c.lineas.join('\n'), lenguaje);
  }

  if (opciones.length < 2 || opciones.length > 4) problema(L(iAbre), 'error', `La pregunta tiene ${opciones.length} opciones; debe tener entre 2 y 4.`);
  const correctas = opciones.filter((o) => o.correcta).length;
  if (puntos === 'sin') {
    if (correctas > 1) problema(L(iAbre), 'error', 'Una pregunta sin puntos admite como mucho una opción marcada con [x].');
  } else if (correctas !== 1) {
    problema(L(iAbre), 'error', `Marca exactamente una opción correcta con «- [x]». Hay ${correctas}.`);
  }
  const ops = opciones.map((o) => {
    const html = md.renderInline(o.fuente);
    const texto = aTexto(html);
    if (texto.length > LIMITES.opcion) problema(o.linea, 'error', `La opción «${texto}» tiene ${texto.length} caracteres; el máximo es ${LIMITES.opcion}.`);
    return { html, texto };
  });

  const explicacionFuente = explicacion.join('\n').trim();
  const explicacionHtml = explicacionFuente ? md.renderInline(explicacionFuente.replace(/\n/g, ' ')) : '';
  const explicacionTexto = aTexto(explicacionHtml);
  if (!explicacionTexto && puntos !== 'sin') problema(L(iAbre), 'aviso', 'La pregunta no tiene explicación. Agrega una línea «> …» que se muestre al revelar la respuesta.');
  if (explicacionTexto.length > LIMITES.explicacion) problema(L(iAbre), 'error', `La explicación tiene ${explicacionTexto.length} caracteres; el máximo es ${LIMITES.explicacion}.`);

  const iCorrecta = opciones.findIndex((o) => o.correcta);
  return {
    tipo: 'pregunta',
    enunciado: enunciadoHtml,
    enunciadoTexto,
    codigo,
    opciones: ops,
    correcta: iCorrecta >= 0 ? iCorrecta : null,
    explicacion: explicacionHtml,
    tiempo,
    puntos,
    diseno,
    notas,
    linea: trozo.linea,
  };
}

// ---------------------------------------------------------------- Deck completo

/** Lee contenido/deck.yml y las secciones. Nunca lanza: los fallos van en `problemas`. */
export function cargarDeck(dirContenido) {
  const problemas = [];
  const archivoDeck = 'deck.yml';
  const rutaDeck = path.join(dirContenido, archivoDeck);
  let cfg = {};
  try {
    cfg = yaml.load(fs.readFileSync(rutaDeck, 'utf8')) || {};
  } catch (e) {
    const linea = e.mark ? e.mark.line + 1 : 1;
    problemas.push({ archivo: archivoDeck, linea, nivel: 'error', mensaje: e.code === 'ENOENT' ? 'No existe contenido/deck.yml.' : `deck.yml no es YAML válido: ${e.reason || e.message}` });
  }

  const juego = cfg.juego || {};
  const tiempoPorDefecto = Number(juego.tiempo_por_defecto) || 20;
  const deck = {
    titulo: String(cfg.titulo || 'Sin título'),
    subtitulo: cfg.subtitulo ? String(cfg.subtitulo) : '',
    curso: cfg.curso ? String(cfg.curso) : '',
    fecha: cfg.fecha ? String(cfg.fecha instanceof Date ? cfg.fecha.toISOString().slice(0, 10) : cfg.fecha) : '',
    integrantes: Array.isArray(cfg.integrantes) ? cfg.integrantes.map(String) : [],
    duracionMin: Number(cfg.duracion_min) || 40,
    juego: { tiempoPorDefecto, lecturaSeg: Number(juego.lectura_seg) || 4 },
    secciones: [],
    items: [],
    totalPreguntas: 0,
  };
  if (!cfg.titulo && !problemas.length) problemas.push({ archivo: archivoDeck, linea: 1, nivel: 'error', mensaje: 'deck.yml necesita «titulo:».' });

  const lista = Array.isArray(cfg.secciones) ? cfg.secciones : [];
  if (!lista.length && !problemas.length) problemas.push({ archivo: archivoDeck, linea: 1, nivel: 'error', mensaje: 'deck.yml necesita «secciones:» con la lista de archivos .md en orden.' });

  let nDiapositiva = 0;
  let nPregunta = 0;
  let nPuntuable = 0;
  lista.forEach((entrada) => {
    const archivo = String(typeof entrada === 'object' && entrada ? entrada.archivo : entrada);
    let texto;
    try {
      texto = fs.readFileSync(path.join(dirContenido, archivo), 'utf8');
    } catch {
      problemas.push({ archivo: archivoDeck, linea: 1, nivel: 'error', mensaje: `deck.yml menciona «${archivo}», pero ese archivo no existe en contenido/.` });
      return;
    }
    const r = leerSeccion(texto, archivo, { tiempoPorDefecto, dirContenido });
    problemas.push(...r.problemas);
    const indice = deck.secciones.length;
    const desde = deck.items.length;
    for (const it of r.items) {
      it.seccion = indice;
      it.archivo = archivo;
      if (it.tipo === 'diapositiva') it.id = `d${++nDiapositiva}`;
      else {
        it.id = `p${++nPregunta}`;
        it.numero = it.puntos === 'sin' ? null : ++nPuntuable;
      }
      deck.items.push(it);
    }
    deck.secciones.push({ indice, archivo, ...r.seccion, desde, hasta: deck.items.length - 1 });
  });
  deck.totalPreguntas = nPuntuable;

  const minutos = deck.secciones.reduce((s, x) => s + x.minutos, 0);
  if (minutos > deck.duracionMin) {
    problemas.push({ archivo: archivoDeck, linea: 1, nivel: 'aviso', mensaje: `Las secciones suman ${minutos} minutos y la sesión dura ${deck.duracionMin}.` });
  }
  return { deck, problemas };
}
