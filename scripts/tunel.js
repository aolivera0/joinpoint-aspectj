// JoinPoint · respaldo: el servidor corre en la laptop y Cloudflare le da una URL pública.
//
//   npm run tunel                      clave del control al azar (se muestra al arrancar)
//   CONTROL_KEY=miclave npm run tunel  con una clave elegida
//
// Usa un «quick tunnel» de Cloudflare: no necesita cuenta, solo tener cloudflared instalado.
// El QR del proyector muestra la URL del túnel, así que sirve con datos móviles o con otra Wi-Fi.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUERTO = Number(process.env.PORT) || 3000;
const CLOUDFLARED = process.env.CLOUDFLARED || 'cloudflared';
// La URL es pública: nada de la clave fija de desarrollo.
const CLAVE = process.env.CONTROL_KEY || crypto.randomBytes(4).toString('hex');

const INSTALAR = `No encontré cloudflared. Instálalo y vuelve a ejecutar «npm run tunel»:
  Windows:  winget install --id Cloudflare.cloudflared
  macOS:    brew install cloudflared
  Linux:    https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/
            (Debian/Ubuntu: descargar el .deb de la última versión e instalarlo con «sudo apt install ./cloudflared*.deb»)`;

let tunel = null;
let servidor = null;
let cerrando = false;

function cerrar(codigo = 0) {
  if (cerrando) return;
  cerrando = true;
  servidor?.kill('SIGTERM'); // el servidor guarda la partida al recibirla
  tunel?.kill('SIGTERM');
  setTimeout(() => process.exit(codigo), 800);
}
process.on('SIGINT', () => cerrar(0));
process.on('SIGTERM', () => cerrar(0));

console.log('Abriendo el túnel de Cloudflare…');
tunel = spawn(CLOUDFLARED, ['tunnel', '--no-autoupdate', '--url', `http://localhost:${PUERTO}`], { stdio: ['ignore', 'pipe', 'pipe'] });

tunel.on('error', (e) => {
  if (e.code === 'ENOENT') console.error(INSTALAR);
  else console.error(`No se pudo arrancar cloudflared: ${e.message}`);
  cerrar(1);
});
tunel.on('exit', (c) => {
  if (cerrando) return;
  console.error(`\ncloudflared se cerró (código ${c}). Sin túnel, los celulares fuera de esta red no pueden entrar.`);
  cerrar(1);
});

// cloudflared escribe la URL en su registro (stderr) unos segundos después de arrancar.
let registro = '';
const espera = setTimeout(() => {
  console.error('cloudflared no dio una URL en 30 s. Revisa la conexión a internet. Lo último que dijo:\n' + registro.slice(-800));
  cerrar(1);
}, 30000);

const leer = (d) => {
  registro += d;
  const m = registro.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
  if (m && !servidor) {
    clearTimeout(espera);
    arrancarServidor(m[0]);
  }
};
tunel.stdout.on('data', leer);
tunel.stderr.on('data', leer);

function arrancarServidor(url) {
  servidor = spawn(process.execPath, [path.join(RAIZ, 'server/index.js')], {
    cwd: RAIZ,
    env: { ...process.env, PORT: String(PUERTO), URL_PUBLICA: url, CONTROL_KEY: CLAVE, NODE_ENV: 'production' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  servidor.stdout.on('data', (d) => {
    const texto = String(d);
    if (texto.includes('escuchando')) {
      console.log(`
  ┌─ JoinPoint por túnel ───────────────────────────────────────
  │  Público (QR)   ${url}
  │  Proyector      http://localhost:${PUERTO}/pantalla   (ábrelo en esta laptop)
  │  Control        ${url}/control
  │  Clave          ${CLAVE}
  └─ Ctrl+C para cerrar. La partida se guarda en data/.
`);
    } else {
      // Las URL de localhost que imprime el servidor aquí confunden: el recuadro ya dice cuáles usar.
      const resto = texto.split('\n').filter((l) => !/^\s+(Celulares|Pantalla|Control)\s+http/.test(l)).join('\n');
      if (resto.trim()) process.stdout.write(resto.endsWith('\n') ? resto : resto + '\n');
    }
  });
  servidor.on('exit', (c) => {
    if (cerrando) return;
    console.error(`\nEl servidor se cerró (código ${c}).${c ? ' ¿Hay otro JoinPoint usando el puerto ' + PUERTO + '? Ciérralo o usa PORT=3001 npm run tunel.' : ''}`);
    cerrar(c || 1);
  });
}
