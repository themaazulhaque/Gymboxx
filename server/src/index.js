import app from './app.js';
import env from './config/env.js';
import { connect } from './db/connect.js';
import { attachRealtime } from './lib/realtime.js';
import { storageSummary } from './lib/storage.js';

/**
 * Boot.
 *
 * The port is whatever the platform injects (`process.env.PORT`), which is how
 * Render assigns one; locally it is 4000. Nothing here assumes localhost: the
 * URL that is printed comes from `PUBLIC_URL` / `RENDER_EXTERNAL_URL`, so the
 * deploy log shows the address a monitor should poll.
 */
const start = async () => {
  /* Configuration warnings are printed once, before the first request, so a
     misconfigured deploy is visible in the Render log rather than discovered
     by a user whose upload disappeared. */
  for (const warning of env.warnings || []) {
    console.warn(`[config] ${warning}`);
  }
  console.log(`[media] storage: ${storageSummary()}`);

  try {
    await connect();
    const server = app.listen(env.port, () => {
      console.log(`[api] GYMBOXX RELOADED - listening on port ${env.port} (${env.nodeEnv})`);
      console.log(`[api] health: ${env.publicUrl}/health  (also /api/health)`);
    });

    /* The realtime channel shares the API's listener, so there is one origin,
       one connection and no second server to secure. */
    attachRealtime(server);

    const shutdown = signal => {
      console.log(`\n[api] ${signal} received - closing`);
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(1), 5000).unref();
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));

    /* A rejected promise somewhere outside a request must not take the process
       down silently; it is logged and the API keeps serving. */
    process.on('unhandledRejection', reason => {
      console.error('[api] unhandled rejection:', reason);
    });
  } catch (error) {
    console.error('[api] failed to start:', error.message);
    process.exit(1);
  }
};

start();
