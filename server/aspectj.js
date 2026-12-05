// Lenguaje AspectJ para highlight.js: Java + lo que AspectJ añade.
// Lo propio de AspectJ sale con la clase .hljs-aspectj (ámbar en pantalla).
import hljs from 'highlight.js/lib/core';
import java from 'highlight.js/lib/languages/java';

const PALABRAS_ASPECTJ = [
  'aspect', 'pointcut', 'before', 'after', 'around', 'proceed', 'returning', 'throwing',
  'declare', 'privileged', 'issingleton', 'perthis', 'pertarget', 'percflow', 'percflowbelow',
  'pertypewithin', 'thisJoinPoint', 'thisJoinPointStaticPart', 'thisEnclosingJoinPointStaticPart',
];

// Designadores de pointcut: solo cuentan si van seguidos de "(" y no son un método (".get(").
const DESIGNADORES = [
  'call', 'execution', 'within', 'withincode', 'get', 'set', 'handler', 'initialization',
  'preinitialization', 'staticinitialization', 'adviceexecution', 'this', 'target', 'args',
  'cflow', 'cflowbelow',
];

function aspectj(hljsApi) {
  const def = java(hljsApi);
  const base = def.keywords;
  def.name = 'AspectJ';
  def.aliases = ['aj'];
  def.keywords = { ...base, aspectj: PALABRAS_ASPECTJ };
  def.contains = [
    // Van antes que los modos de Java, que si no leerían "pointcut x()" o
    // "Object around()" como declaraciones de método.
    { scope: 'aspectj', match: /\bpointcut\b/ },
    {
      match: [/[\w.<>[\]]+/, /\s+/, /around(?=\s*\()/],
      scope: { 1: 'type', 3: 'aspectj' },
    },
    {
      scope: 'aspectj',
      match: new RegExp(`(?<![.\\w])(?:${DESIGNADORES.join('|')})(?=\\s*\\()`),
    },
    {
      // declare parents / error / warning / soft / precedence
      match: [/\bdeclare/, /\s+/, /(?:parents|error|warning|soft|precedence)\b/],
      scope: { 1: 'aspectj', 3: 'aspectj' },
    },
    ...def.contains,
  ];
  return def;
}

hljs.registerLanguage('java', java);
hljs.registerLanguage('aspectj', aspectj);

const LENGUAJES = new Set(['aspectj', 'aj', 'java']);

const escapar = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Colorea código y devuelve una lista de líneas HTML (cada una con sus etiquetas cerradas). */
export function colorear(codigo, lenguaje) {
  const lang = (lenguaje || '').toLowerCase();
  const html = LENGUAJES.has(lang)
    ? hljs.highlight(codigo, { language: lang === 'aj' ? 'aspectj' : lang, ignoreIllegals: true }).value
    : escapar(codigo);
  return dividirLineas(html);
}

/** Parte HTML de highlight.js por líneas, cerrando y reabriendo los <span> que cruzan un salto. */
export function dividirLineas(html) {
  const lineas = [];
  const abiertas = [];
  let actual = '';
  for (const trozo of html.match(/<span[^>]*>|<\/span>|\n|[^<\n]+|</g) || []) {
    if (trozo === '\n') {
      lineas.push(actual + '</span>'.repeat(abiertas.length));
      actual = abiertas.join('');
    } else if (trozo.startsWith('<span')) {
      abiertas.push(trozo);
      actual += trozo;
    } else if (trozo === '</span>') {
      abiertas.pop();
      actual += trozo;
    } else {
      actual += trozo;
    }
  }
  lineas.push(actual + '</span>'.repeat(abiertas.length));
  return lineas;
}
