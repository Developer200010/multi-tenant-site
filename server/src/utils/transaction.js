import mongoose from 'mongoose';
import logger from './logger.js';

let supported = null; // unknown until the first attempt

const isUnsupported = (err) => err?.code === 20 || /Transaction numbers are only allowed|replica set/i.test(err?.message || '');

// Runs fn(session) inside a MongoDB transaction (retried on transient conflicts).
// On a standalone server (no replica set) it runs fn(null): callers keep their own compensation logic.
export async function runInTransaction(fn) {
  if (supported === false) return fn(null);
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => { result = await fn(session); });
    supported = true;
    return result;
  } catch (err) {
    if (supported === null && isUnsupported(err)) {
      supported = false;
      logger.warn('MongoDB transactions unavailable (standalone server) — using compensating writes');
      return fn(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}
