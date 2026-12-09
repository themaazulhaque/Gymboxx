/* Reproduces the failing admin list route in-process so the stack is visible. */
import 'dotenv/config';
import app from '../server/src/app.js';
import { connect } from '../server/src/db/connect.js';

await connect();

const server = app.listen(4100, async () => {
  const login = await fetch('http://localhost:4100/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@gymboxx.example', password: 'ChangeThis!2026' })
  });
  const cookie = login.headers.get('set-cookie').split(';')[0];

  const res = await fetch('http://localhost:4100/api/admin/trainers', { headers: { Cookie: cookie } });
  console.log('status', res.status);
  console.log('body', await res.text());
  server.close();
  process.exit(0);
});
