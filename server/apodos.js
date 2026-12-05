// Validación de apodos: longitud, caracteres, unicidad y palabras bloqueadas.

export const APODO_MAX = 16;

// Raíces que no se aceptan en un apodo. Se comparan sin tildes y con sustituciones
// típicas (4→a, 3→e, 1→i, 0→o, 5→s, @→a). Las raíces cortas solo bloquean la palabra
// exacta, para no rechazar «cálculo» por contener «culo».
const BLOQUEADAS = [
  'puta', 'puto', 'putas', 'putos', 'hijueputa', 'hdp', 'mierda', 'verga', 'culo', 'culos',
  'pendejo', 'pendeja', 'marica', 'maricon', 'gonorrea', 'malparido', 'malparida', 'carechimba',
  'pene', 'vagina', 'chupamela', 'mamaguevo', 'mamahuevo', 'perra', 'zorra', 'coño', 'cono',
  'polla', 'follar', 'violar', 'nazi', 'hitler', 'fuck', 'shit', 'bitch', 'dick', 'pussy', 'nigger', 'nigga',
];
const RAIZ_MIN = 6; // a partir de este largo también se bloquea como parte de otra palabra

const SUSTITUCIONES = { 4: 'a', '@': 'a', 3: 'e', 1: 'i', '!': 'i', 0: 'o', 5: 's', $: 's', 7: 't' };

/** Clave para comparar apodos: minúsculas, sin tildes, sin espacios repetidos. */
export function claveApodo(apodo) {
  return apodo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function contieneBloqueada(apodo) {
  const base = claveApodo(apodo).replace(/[4@3150!$7]/g, (c) => SUSTITUCIONES[c]);
  const palabras = base.split(/[^a-zñ]+/).filter(Boolean);
  const junto = palabras.join('');
  return BLOQUEADAS.some((b) => {
    const clave = claveApodo(b);
    if (palabras.includes(clave)) return true;
    return clave.length >= RAIZ_MIN && junto.includes(clave);
  });
}

/**
 * Limpia y valida un apodo.
 * @param {string} entrada lo que escribió la persona
 * @param {Iterable<string>} existentes apodos ya en uso
 * @returns {{ok: true, apodo: string} | {ok: false, error: string}}
 */
export function validarApodo(entrada, existentes = []) {
  const apodo = String(entrada ?? '')
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!apodo) return { ok: false, error: 'Escribe un apodo.' };
  if ([...apodo].length > APODO_MAX) return { ok: false, error: `Máximo ${APODO_MAX} caracteres.` };
  if (!/[\p{L}\p{N}]/u.test(apodo)) return { ok: false, error: 'El apodo necesita al menos una letra o un número.' };
  if (contieneBloqueada(apodo)) return { ok: false, error: 'Ese apodo no está permitido. Prueba con otro.' };
  const clave = claveApodo(apodo);
  for (const otro of existentes) {
    if (claveApodo(otro) === clave) return { ok: false, error: 'Alguien ya usa ese apodo. Prueba con otro.' };
  }
  return { ok: true, apodo };
}
