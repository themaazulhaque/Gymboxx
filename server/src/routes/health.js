import mongoose from 'mongoose';
import env from '../config/env.js';

/* --------------------------------------------------------------------------
   HEALTH PROBE

   One handler, mounted at both `/health` and `/api/health`, so an uptime
   monitor and the front end can use whichever URL their platform documents.

   Two rules make it safe for UptimeRobot's 5-minute ping:

     1. It never waits on the database. `mongoose.connection.readyState` is a
        local number, so a cluster that is reconnecting cannot hold the
        response open and make the monitor time out.
     2. It always answers with HTTP 200, quickly. A degraded database is
        reported in the body (`ok: false`, `status: "degraded"`) instead of a
        5xx, because Render restarts a service whose health check fails and a
        restart loop is worse than a truthful degraded report.

   No authentication, no rate limiting (see middleware/rateLimit.js), no
   database query, no secrets.
   -------------------------------------------------------------------------- */

const DB_STATES = ['disconnected', 'connected', 'connecting', 'disconnecting'];

export const health = (_req, res) => {
  const readyState = mongoose.connection.readyState;
  const dbStatus = DB_STATES[readyState] || 'unknown';

  /* connected = fully healthy, connecting = starting up, anything else is
     degraded. `ok` is the machine-readable answer. */
  const ok = readyState === 1;
  const status = readyState === 1 ? 'ok' : readyState === 2 ? 'starting' : 'degraded';

  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Robots-Tag', 'noindex');

  res.status(200).json({
    ok,
    status,
    service: 'gymboxx-api',
    version: env.version,
    env: env.nodeEnv,
    media: env.media.store,
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    db: { status: dbStatus, readyState }
  });
};

export default health;
