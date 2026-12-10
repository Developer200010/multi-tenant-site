import { Router } from 'express';
import { z } from 'zod';
import User from '../../models/User.js';
import ApiError from '../../utils/ApiError.js';
import validate from '../../middleware/validate.js';
import { audit } from '../../utils/audit.js';
import { consentFlag, consentSummary } from '../legal/legal.service.js';
import { searchRegex, parsePaging, pageResult, parseSort } from '../../utils/query.js';

// Guest (traveller) accounts.
const router = Router();

router.get('/', async (req, res) => {
  const paging = parsePaging(req.query);
  const filter = { role: 'guest' };
  if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
  const rx = searchRegex(req.query.q);
  if (rx) filter.$or = [{ email: rx }, { firstName: rx }, { lastName: rx }];
  const [items, total] = await Promise.all([
    User.find(filter).sort(parseSort(req.query.sort, ['createdAt', 'email', 'lastLoginAt'])).skip(paging.skip).limit(paging.limit).lean(),
    User.countDocuments(filter),
  ]);
  res.json(pageResult(items.map((u) => ({
    id: u._id, firstName: u.firstName, lastName: u.lastName, email: u.email, status: u.status,
    language: u.language, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt, consent: consentFlag(u),
  })), total, paging));
});

router.get('/:id/consent', async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, role: 'guest' }).lean();
  if (!user) throw ApiError.notFound('Traveller not found');
  res.json(await consentSummary(user));
});

const updateSchema = z.object({ status: z.enum(['active', 'suspended']) });

router.patch('/:id', validate(updateSchema), async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, role: 'guest' });
  if (!user) throw ApiError.notFound('Traveller not found');
  user.status = req.body.status;
  if (req.body.status === 'suspended') user.tokenVersion += 1;
  await user.save();
  audit(req, `traveller.${req.body.status === 'suspended' ? 'suspend' : 'activate'}`, { targetType: 'user', targetId: user._id, targetLabel: user.email });
  res.json({ id: user._id, status: user.status });
});

router.delete('/:id', async (req, res) => {
  const user = await User.findOneAndDelete({ _id: req.params.id, role: 'guest' });
  if (!user) throw ApiError.notFound('Traveller not found');
  audit(req, 'traveller.delete', { targetType: 'user', targetId: user._id, targetLabel: user.email });
  res.status(204).end();
});

export default router;
