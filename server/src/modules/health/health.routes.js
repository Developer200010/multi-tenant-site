import { Router } from 'express';
import { dbStatus } from '../../config/db.js';
import env from '../../config/env.js';

const router = Router();

router.get('/', (req, res) => {
  res.json({
    status: 'ok',
    env: env.nodeEnv,
    db: dbStatus(),
    uptime: Math.round(process.uptime()),
    time: new Date().toISOString(),
  });
});

export default router;
