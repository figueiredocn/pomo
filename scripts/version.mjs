// Mantém a versão do app igual em package.json, src-tauri/tauri.conf.json, src-tauri/Cargo.toml
// src-tauri/Cargo.lock e package-lock.json. A verificação de atualização compara esta versão com a última release.
//
//   node scripts/version.mjs set 0.3.0     grava a versão nos 5 arquivos
//   node scripts/version.mjs check         falha se os arquivos divergirem entre si
//   node scripts/version.mjs check 0.3.0   falha se divergirem ou se não forem 0.3.0 (usado no CI com a tag)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const p = (f) => fileURLToPath(new URL(f, root));
const SEMVER = /^\d{1,6}\.\d{1,6}\.\d{1,6}$/;

const files = {
  pkg: p('package.json'),
  conf: p('src-tauri/tauri.conf.json'),
  cargo: p('src-tauri/Cargo.toml'),
  lock: p('src-tauri/Cargo.lock'),
  npmLock: p('package-lock.json'),
};

const CARGO_RE = /(\[package\][^\[]*?\nversion = ")([^"]+)(")/;
const LOCK_RE = /(\[\[package\]\]\r?\nname = "pomo"\r?\nversion = ")([^"]+)(")/;
const JSON_RE = /("version":\s*")([^"]+)(")/;

function read(f) {
  return readFileSync(f, 'utf8');
}

function current() {
  return {
    'package.json': JSON.parse(read(files.pkg)).version,
    'tauri.conf.json': JSON.parse(read(files.conf)).version,
    'Cargo.toml': CARGO_RE.exec(read(files.cargo))?.[2],
    'Cargo.lock': LOCK_RE.exec(read(files.lock))?.[2],
    'package-lock.json': JSON.parse(read(files.npmLock)).packages?.['']?.version,
  };
}

const [cmd, arg] = process.argv.slice(2);

if (cmd === 'set') {
  if (!SEMVER.test(arg ?? '')) {
    console.error('Uso: node scripts/version.mjs set X.Y.Z');
    process.exit(2);
  }
  writeFileSync(files.pkg, read(files.pkg).replace(JSON_RE, `$1${arg}$3`));
  writeFileSync(files.conf, read(files.conf).replace(JSON_RE, `$1${arg}$3`));
  writeFileSync(files.cargo, read(files.cargo).replace(CARGO_RE, `$1${arg}$3`));
  writeFileSync(files.lock, read(files.lock).replace(LOCK_RE, `$1${arg}$3`));
  const npmLock = JSON.parse(read(files.npmLock));
  npmLock.version = arg;
  if (npmLock.packages?.['']) npmLock.packages[''].version = arg;
  writeFileSync(files.npmLock, JSON.stringify(npmLock, null, 2) + '\n');
  console.log(`Versão ${arg} gravada em package.json, package-lock.json, tauri.conf.json, Cargo.toml e Cargo.lock.`);
} else if (cmd === 'check') {
  const v = current();
  const values = Object.values(v);
  const same = values.every((x) => x && x === values[0]);
  if (!same) {
    console.error('As versões divergem:', v);
    process.exit(1);
  }
  if (arg && arg !== values[0]) {
    console.error(`A tag/versão esperada é ${arg}, mas o app está em ${values[0]}. Rode: node scripts/version.mjs set ${arg}`);
    process.exit(1);
  }
  console.log(`Versão ${values[0]} consistente em todos os arquivos.`);
} else {
  console.error('Uso: node scripts/version.mjs set X.Y.Z | check [X.Y.Z]');
  process.exit(2);
}
