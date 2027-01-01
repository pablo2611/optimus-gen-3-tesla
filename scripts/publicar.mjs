// Compila y sube dist/ a la rama gh-pages. Uso: npm run publicar
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, cpSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const git = (args, cwd = '.') => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
const remoto = git(['remote', 'get-url', 'origin']);
const nombre = git(['config', 'user.name']), correo = git(['config', 'user.email']);
const version = git(['rev-parse', '--short', 'HEAD']);
if (git(['status', '--porcelain'])) { console.error('Hay cambios sin confirmar. Haz el commit antes de publicar.'); process.exit(1); }

execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit'], { stdio: 'inherit' });
execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build'], { stdio: 'inherit' });

const carpeta = mkdtempSync(join(tmpdir(), 'optimus-'));
try {
  cpSync('dist', carpeta, { recursive: true });
  writeFileSync(join(carpeta, '.nojekyll'), '');
  git(['init', '-q', '-b', 'gh-pages'], carpeta);
  git(['config', 'core.autocrlf', 'false'], carpeta);
  git(['add', '-A'], carpeta);
  git(['-c', `user.name=${nombre}`, '-c', `user.email=${correo}`, 'commit', '-q', '-m', `Publica ${version}`], carpeta);
  // gh-pages solo guarda el resultado compilado, por eso se reemplaza entera.
  git(['push', '-f', remoto, 'gh-pages'], carpeta);
  console.log(`Publicado ${version}`);
} finally { rmSync(carpeta, { recursive: true, force: true }); }
