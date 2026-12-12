/* Start a local mongod for development.
   Usage: node scripts/start-mongodb.mjs
   The connection string it prints matches the default in server/.env */

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const binDir = join(root, '.tooling', 'mongodb', 'mongodb-win32-x86_64-windows-8.0.4', 'bin');
const dbPath = join(root, '.data', 'mongodb');
const logPath = join(root, '.data', 'mongod.log');
const port = process.env.MONGO_PORT || 27017;

// The bundled binary under .tooling is gitignored, so a fresh clone resolves
// mongod from an explicit path, then from the local copy, then from PATH.
const candidates = [
  process.env.MONGOD_BIN,
  process.env.MONGO_BIN,
  join(binDir, process.platform === 'win32' ? 'mongod.exe' : 'mongod'),
  'mongod',
];
const mongod = candidates.find((c) => c && (c === 'mongod' || existsSync(c)));

if (!mongod) {
  console.error('No mongod found. Tried:', candidates.filter(Boolean).join(', '));
  console.error('Install MongoDB Community Server, or set MONGOD_BIN=/path/to/mongod.');
  process.exit(1);
}

mkdirSync(dbPath, { recursive: true });
mkdirSync(join(root, '.data'), { recursive: true });

const child = spawn(
  mongod,
  ['--dbpath', dbPath, '--port', port, '--bind_ip', '127.0.0.1', '--logpath', logPath, '--logappend'],
  { stdio: ['ignore', 'pipe', 'pipe'] }
);

child.stdout.on('data', d => process.stdout.write(d));
child.stderr.on('data', d => process.stderr.write(d));

child.on('exit', code => {
  console.log('mongod exited with code', code);
  process.exit(code ?? 0);
});

console.log(`mongod starting → mongodb://127.0.0.1:${port}/gymboxx  (dbpath: ${dbPath})`);
