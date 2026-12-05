import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('la versión estática lleva todo dentro y no incluye las notas', () => {
  const salida = fs.mkdtempSync(path.join(os.tmpdir(), 'joinpoint-estatico-'));
  try {
    execFileSync(process.execPath, [path.join(RAIZ, 'scripts/build-static.js'), '--salida', salida], { stdio: 'pipe' });
    const html = fs.readFileSync(path.join(salida, 'index.html'), 'utf8');
    assert.ok(fs.existsSync(path.join(salida, 'img/tejido.svg')));
    assert.ok(fs.existsSync(path.join(salida, '.nojekyll')));
    // Nada que dependa de un servidor: ni módulos, ni rutas absolutas, ni socket.io.
    assert.doesNotMatch(html, /type="module"|src="\/|href="\/|url\("\/|socket\.io/);
    assert.doesNotMatch(html, /\/contenido\/img\//);
    assert.match(html, /font\/woff2;base64,/);

    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    assert.equal(scripts.length, 2);
    const deck = vm.runInNewContext(`${scripts[0]}; DECK`);
    assert.ok(deck.items.length > 0);
    assert.ok(deck.items.every((it) => !('notas' in it) && !('archivo' in it)));
    assert.ok(deck.items.some((it) => it.tipo === 'pregunta' && Number.isInteger(it.correcta)));
    // El código empaquetado es JavaScript válido como script clásico.
    assert.doesNotThrow(() => new vm.Script(scripts[1]));
  } finally {
    fs.rmSync(salida, { recursive: true, force: true });
  }
});
