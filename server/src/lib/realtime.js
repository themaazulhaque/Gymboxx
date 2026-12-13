import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import { User } from '../models/User.js';
import { AUTH_COOKIE } from '../middleware/auth.js';

/* --------------------------------------------------------------------------
   REAL-TIME ADMIN CHANNEL

   One Socket.IO server, mounted on the API's own HTTP listener. It carries the
   same enquiries Web Push carries, so a dashboard that is open hears about a
   new enquiry the moment it is saved — and a dashboard that is closed keeps
   relying on Web Push, which is untouched.

   Rules this file enforces:
     - the browser never says who it is. The session cookie is verified against
       the database, and only a user the database confirms is an administrator
       is ever put in the admin room.
     - the payload carries no customer detail. The room receives the kind of
       enquiry and its reference, exactly like the push payload.
     - enquiry persistence never touches this path. It is called after the save,
       and a failure here is logged and dropped.
   -------------------------------------------------------------------------- */

/** The room an authenticated administrator is placed in. */
export const ADMIN_ROOM = 'gymboxx-admins';

let io = null;

/**
 * Reads the session cookie out of a Socket.IO handshake.
 * The name matches the API's own cookie, so the admin's existing login is what
 * authorises the socket — there is no second credential to manage.
 */
const tokenFromHandshake = handshake => {
  const header = handshake.headers?.cookie;
  if (!header) return '';
  const match = header.match(new RegExp(`(?:^|;\\s*)${AUTH_COOKIE}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : '';
};

/** Attaches the realtime server to the API's HTTP listener. */
export function attachRealtime(httpServer) {
  io = new Server(httpServer, {
    path: '/socket.io',
    /* Same allow-list as the HTTP layer, so a preview deployment that can call
       the API can also open its realtime channel. */
    cors: { origin: (origin, cb) => cb(null, env.isOriginAllowed(origin)), credentials: true }
  });

  /* Handshake authorisation. A rejected connection is refused here, before any
     room is joined, so an anonymous visitor cannot even sit in the lobby. */
  io.use(async (socket, next) => {
    try {
      const token = tokenFromHandshake(socket.handshake);
      if (!token) return next(new Error('authentication required'));

      const payload = jwt.verify(token, env.jwtSecret);
      const user = await User.findById(payload.sub).select('name email role active tokenVersion');
      if (!user || !user.active) return next(new Error('authentication required'));
      if (Number(payload.ver ?? 0) !== Number(user.tokenVersion ?? 0)) {
        return next(new Error('session expired'));
      }
      if (user.role !== 'owner' && user.role !== 'admin') {
        return next(new Error('administrators only'));
      }

      socket.data.user = { id: String(user._id), email: user.email, role: user.role };
      next();
    } catch {
      next(new Error('authentication required'));
    }
  });

  io.on('connection', socket => {
    /* Only after the handshake has verified the session. */
    socket.join(ADMIN_ROOM);

    /* A heartbeat keeps proxies from dropping an idle dashboard connection. */
    socket.on('ping', () => socket.emit('pong'));

    /* Leaving is enough: Socket.IO removes the socket from every room it was
       in, and the server drops it when the process restarts. */
    socket.on('disconnect', () => {
      socket.leave(ADMIN_ROOM);
    });
  });

  return io;
}

/**
 * Tells every connected administrator about a saved enquiry.
 *
 * The payload is deliberately minimal — the reference and the kind only. The
 * name, email, phone and message stay behind the admin page's own
 * authentication, which is why nothing here can leak them.
 */
export function emitEnquiry(enquiry) {
  if (!io) return { delivered: 0 };
  const payload = {
    id: String(enquiry._id),
    source: enquiry.source || 'membership',
    at: new Date().toISOString()
  };
  io.to(ADMIN_ROOM).emit('enquiry:new', payload);
  return { delivered: io.sockets.adapter.rooms.get(ADMIN_ROOM)?.size || 0 };
}