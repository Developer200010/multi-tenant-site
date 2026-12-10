import mongoose from 'mongoose';
import User from '../../models/User.js';
import Tenant from '../../models/Tenant.js';
import ApiError from '../../utils/ApiError.js';
import logger from '../../utils/logger.js';
import env from '../../config/env.js';
import { uniqueSlug } from '../../utils/slugify.js';
import { createResetToken, hashToken } from '../../utils/tokens.js';
import { normalizePhone } from '../../utils/phone.js';
import { applyConsent, logAcceptance } from '../legal/legal.service.js';

const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

export async function assertEmailFree(email, exceptUserId) {
  if (await User.exists({ email, ...(exceptUserId && { _id: { $ne: exceptUserId } }) })) {
    throw ApiError.conflict('An account with this email already exists', { email: 'This email is already registered' });
  }
}

export async function assertPhoneFree(phone, exceptUserId) {
  if (phone && await User.exists({ phone, ...(exceptUserId && { _id: { $ne: exceptUserId } }) })) {
    throw ApiError.conflict('An account with this phone number already exists', { phone: 'This phone number is already registered' });
  }
}

// Live availability for the signup form (only reports on the fields sent).
export async function checkAvailability({ email, phone, phoneCountry }) {
  const result = {};
  if (email) result.email = !(await User.exists({ email }));
  if (phone && phoneCountry) {
    const e164 = normalizePhone(phone, phoneCountry);
    result.phoneValid = !!e164;
    if (e164) result.phone = !(await User.exists({ phone: e164 }));
  }
  return result;
}

export async function registerGuest(data, meta) {
  await assertEmailFree(data.email);
  const { acceptTerms: _a, visitorId, password, ...userData } = data;
  const user = new User({ ...userData, role: 'guest', tenantId: null });
  await user.setPassword(password);
  applyConsent(user, meta);
  await user.save();
  await logAcceptance(user, { visitorId, source: 'signup-guest', meta });
  return { user, tenant: null };
}

// Creates the tenant (B&B business) and its owner account together.
export async function registerOwner(data, meta) {
  await assertEmailFree(data.email);
  await assertPhoneFree(data.phone);
  const { propertyName, password, acceptTerms: _a, visitorId, ...userData } = data;

  const tenant = new Tenant({ name: propertyName, slug: await uniqueSlug(Tenant, propertyName) });
  const user = new User({ ...userData, role: 'owner', tenantId: tenant._id });
  await user.setPassword(password);
  applyConsent(user, meta);
  tenant.ownerId = user._id;

  // Save both or neither (transactions need a replica set; fall back to manual cleanup).
  try {
    await tenant.save();
    await user.save();
  } catch (err) {
    await Tenant.deleteOne({ _id: tenant._id }).catch(() => {});
    throw err;
  }
  await logAcceptance(user, { visitorId, source: 'signup-owner', meta });
  return { user, tenant };
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  // Same message for unknown email and wrong password (no account enumeration)
  if (!user || !(await user.checkPassword(password))) {
    throw ApiError.unauthorized('Incorrect email or password');
  }
  if (user.status !== 'active') throw ApiError.forbidden('This account is suspended');

  user.lastLoginAt = new Date();
  await user.save();
  const tenant = user.tenantId ? await Tenant.findById(user.tenantId) : null;
  return { user, tenant };
}

export async function getSession(userId) {
  if (!mongoose.isValidObjectId(userId)) throw ApiError.unauthorized();
  const user = await User.findById(userId);
  if (!user || user.status !== 'active') throw ApiError.unauthorized('Session expired');
  const tenant = user.tenantId ? await Tenant.findById(user.tenantId) : null;
  return { user, tenant };
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user || user.status !== 'active') throw ApiError.unauthorized('Session expired');
  if (!(await user.checkPassword(currentPassword))) {
    throw ApiError.badRequest('Your current password is incorrect', { currentPassword: 'Incorrect password' });
  }
  if (await user.checkPassword(newPassword)) {
    throw ApiError.badRequest('Choose a password different from the current one', { newPassword: 'Same as the current password' });
  }
  await user.setPassword(newPassword);
  user.tokenVersion += 1;
  await user.save();
  return user;
}

export async function forgotPassword(email) {
  const user = await User.findOne({ email });
  if (!user) return; // respond the same either way

  const { token, hash } = createResetToken();
  user.passwordResetTokenHash = hash;
  user.passwordResetExpires = new Date(Date.now() + RESET_TTL_MS);
  await user.save();

  const link = `${env.clientUrl}/reset-password?token=${token}`;
  // TODO (Step 6): send via email (AWS SES). In development the link is logged.
  logger.info(`Password reset link for ${email}: ${link}`);
}

export async function resetPassword({ token, password }) {
  const user = await User.findOne({
    passwordResetTokenHash: hashToken(token),
    passwordResetExpires: { $gt: new Date() },
  });
  if (!user) throw ApiError.badRequest('This reset link is invalid or has expired');

  await user.setPassword(password);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpires = undefined;
  user.tokenVersion += 1; // log out all existing sessions
  await user.save();
}
