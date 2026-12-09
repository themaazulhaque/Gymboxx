import { Activity } from '../models/Activity.js';

/**
 * Records an entry for the admin activity feed.
 * Never throws — a failed log must not break the operation it describes.
 */
export const logActivity = async ({ type, message, actor = 'system', targetType = '', targetId = '', meta = {} }) => {
  try {
    await Activity.create({ type, message, actor, targetType, targetId, meta });
  } catch (error) {
    console.warn('[activity] failed to record', type, error.message);
  }
};

export const actorOf = req => req.user?.email || req.user?.name || 'system';
