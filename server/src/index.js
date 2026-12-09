import app from './app.js';
import env from './config/env.js';
import { connect } from './db/connect.js';

const start = async () => {
  try {
    await connect();
    const server = app.listen(env.port, () => {
      console.log(`[api] GYMBOXX RELOADED — listening on http://localhost:${env.port}`);
      console.log(`[api] health: http://localhost:${env.port}/api/health`);
    });

    const shutdown = signal => {
      console.log(`\n[api] ${signal} received — closing`);
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(1), 5000).unref();
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error('[api] failed to start:', error.message);
    process.exit(1);
  }
};

start();
