/* Uploads a real iPhone HEIC through the endpoint and reports exactly what it
   returns, so the stored-path question is settled by observation. */
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'http://127.0.0.1:4000';
const UPLOADS = 'C:/Users/maazu/OneDrive/Desktop/gymbox/server/uploads';

const login = await fetch(`${BASE}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'admin@gymboxx.example', password: 'ChangeThis!2026' })
});
const cookie = login.headers.get('set-cookie').split(';')[0];

const heicName = fs.readdirSync(UPLOADS).find(f => /\.heic$/i.test(f));
const heicPath = path.join(UPLOADS, heicName);

console.log(`uploading ${heicName} (${fs.statSync(heicPath).size} bytes)\n`);

const body = new FormData();
body.append('file', new Blob([fs.readFileSync(heicPath)]), 'IMG_0001.HEIC');

const res = await fetch(`${BASE}/api/upload`, { method: 'POST', body, headers: { Cookie: cookie } });
const data = await res.json();
console.log(`status: ${res.status}`);
console.log('response:', JSON.stringify(data, null, 2));

/* Clean up whatever this test created. */
for (const key of ['path', 'original']) {
  if (!data[key]) continue;
  const onDisk = path.join(UPLOADS, path.basename(data[key]));
  if (fs.existsSync(onDisk)) fs.unlinkSync(onDisk);
  console.log(`cleaned: ${path.basename(data[key])}`);
}
console.log('\nfiles now:', fs.readdirSync(UPLOADS).join(', '));