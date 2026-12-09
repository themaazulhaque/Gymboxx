import mongoose from 'mongoose';
import env from '../config/env.js';

mongoose.set('strictQuery', true);

export const connect = async () => {
  if (mongoose.connection.readyState === 1) return mongoose.connection;

  await mongoose.connect(env.mongodbUri, {
    serverSelectionTimeoutMS: 8000,
    maxPoolSize: 10
  });

  const { host, port, name } = mongoose.connection;
  console.log(`[db] connected → ${host}:${port}/${name}`);

  mongoose.connection.on('error', err => console.error('[db] error', err.message));
  mongoose.connection.on('disconnected', () => console.warn('[db] disconnected'));

  return mongoose.connection;
};

export const disconnect = async () => {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
};
