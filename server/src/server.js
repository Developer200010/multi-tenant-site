import app from './app.js';
import env from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import logger from './utils/logger.js';
import { ensureDefaultCategories } from './config/seedCategories.js';
import { runMigrations } from './config/migrations.js';

async function start() {
  try {
    await connectDB();
    if (env.mongoUri) {
      await runMigrations();
      await ensureDefaultCategories();
    }
  } catch (err) {
    logger.error('MongoDB connection failed:', err.message);
    if (env.isProd) process.exit(1);
  }

  const server = app.listen(env.port, () => {
    logger.info(`API running on http://localhost:${env.port} (${env.nodeEnv})`);
  });

  const shutdown = async (signal) => {
    logger.info(`${signal} received, shutting down`);
    server.close();
    await disconnectDB().catch(() => {});
    process.exit(0);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
