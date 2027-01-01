// Corre las pruebas de Rust compiladas a WASI dentro de Node: no hace falta un compilador de C.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { WASI } from 'node:wasi';
const r = spawnSync('cargo', ['test', '--no-run', '--message-format=json', '--target', 'wasm32-wasip1', '--manifest-path', 'rust/Cargo.toml'], { encoding: 'utf8', maxBuffer: 1 << 26 });
if (r.status) { console.error(r.stderr); process.exit(1); }
const exe = r.stdout.trim().split('\n').map((l) => JSON.parse(l)).find((m) => m.executable)?.executable;
const wasi = new WASI({ version: 'preview1', args: ['pruebas', '--test-threads=1'], returnOnExit: true });
const { instance } = await WebAssembly.instantiate(readFileSync(exe), wasi.getImportObject());
process.exit(wasi.start(instance));
