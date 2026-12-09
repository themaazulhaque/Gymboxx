/* Starts the API server with stdout and stderr merged into one log file.
   Usage: node scripts/start-api.mjs        (foreground)
   The API writes to `server/.data/api.log` so errors are always visible. */

import { spawn } from 'node:child_process';
import { mkdirSync, openSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const serverRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const logDir = join(serverRoot, '.data');
mkdirSync(logDir, { recursive: true });

const logFile = join(logDir, 'api.log');
const out = openSync(logFile, 'a');

const child = spawn(process.execPath, [join(serverRoot, 'src', 'index.js')], {
  cwd: serverRoot,
  stdio: ['ignore', out, out],
  env: process.env
});

child.on('exit', code => {
  console.log(`api exited with code ${code}`);
  process.exit(code ?? 0);
});

console.log(`api starting → log: ${logFile}`);
