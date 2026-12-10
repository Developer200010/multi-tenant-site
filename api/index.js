// Vercel serverless entry: runs the same Express app as server/src/server.js,
// but without app.listen(). Vercel calls the exported handler for every /api request.
import app from '../server/src/app.js';
import env from '../server/src/config/env.js';
import { connectDB } from '../server/src/config/db.js';
import { runMigrations } from '../server/src/config/migrations.js';
import { ensureDefaultCategories } from '../server/src/config/seedCategories.js';

// Connect once per function instance and reuse it for later requests.
let ready = null;
function init() {
  ready ??= (async () => {
    await connectDB();
    if (env.mongoUri) {
      await runMigrations();
      await ensureDefaultCategories();
    }
  })().catch((err) => {
    ready = null; // let the next request try again
    throw err;
  });
  return ready;
}

export default async function handler(req, res) {
  try {
    await init();
  } catch (err) {
    console.error('Startup failed:', err.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ error: { message: 'Service temporarily unavailable' } }));
  }
  return app(req, res);
}
