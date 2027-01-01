// Compila el motor de Rust a WebAssembly y lo deja en public/.
import { spawnSync } from 'node:child_process';
import { copyFileSync, statSync } from 'node:fs';
const r = spawnSync('cargo', ['build', '--release', '--target', 'wasm32-unknown-unknown', '--manifest-path', 'rust/Cargo.toml'], { stdio: 'inherit' });
if (r.error || r.status) { console.error(r.error?.message ?? 'Falló la compilación de Rust'); process.exit(1); }
copyFileSync('rust/target/wasm32-unknown-unknown/release/optimus_motor.wasm', 'public/modelo/motor.wasm');
console.log(`motor.wasm: ${(statSync('public/modelo/motor.wasm').size / 1024).toFixed(1)} kB`);
