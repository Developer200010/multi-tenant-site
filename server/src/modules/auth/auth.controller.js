import * as authService from './auth.service.js';
import ApiError from '../../utils/ApiError.js';
import { requestMeta } from '../legal/legal.service.js';
import {
  REFRESH_COOKIE,
  refreshCookieOptions,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/tokens.js';

// Sets the refresh cookie and returns { accessToken, user, tenant }.
function sendSession(res, { user, tenant }, { remember = false, status = 200 } = {}) {
  const refresh = signRefreshToken(user, remember);
  res.cookie(REFRESH_COOKIE, refresh.token, refreshCookieOptions(refresh.maxAge));
  res.status(status).json({
    accessToken: signAccessToken(user),
    user: user.toPublic(),
    tenant: tenant ? tenant.toSummary() : null,
  });
}

export async function registerGuest(req, res) {
  const session = await authService.registerGuest(req.body, requestMeta(req));
  sendSession(res, session, { status: 201 });
}

export async function registerOwner(req, res) {
  const session = await authService.registerOwner(req.body, requestMeta(req));
  sendSession(res, session, { status: 201 });
}

export async function login(req, res) {
  const session = await authService.login(req.body);
  sendSession(res, session, { remember: !!req.body.remember });
}

// Issues a new access token (and rotates the refresh cookie) from the refresh cookie.
export async function refresh(req, res) {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) throw ApiError.unauthorized('No session');

  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    res.clearCookie(REFRESH_COOKIE, refreshCookieOptions());
    throw ApiError.unauthorized('Session expired');
  }

  const session = await authService.getSession(payload.sub);
  if (session.user.tokenVersion !== payload.tv) {
    res.clearCookie(REFRESH_COOKIE, refreshCookieOptions());
    throw ApiError.unauthorized('Session expired');
  }
  sendSession(res, session, { remember: payload.rm === 1 });
}

export function logout(req, res) {
  res.clearCookie(REFRESH_COOKIE, refreshCookieOptions());
  res.status(204).end();
}

export async function me(req, res) {
  const { user, tenant } = await authService.getSession(req.auth.userId);
  res.json({ user: user.toPublic(), tenant: tenant ? tenant.toSummary() : null });
}

export async function updateMe(req, res) {
  const { user } = await authService.getSession(req.auth.userId);
  const { phone, phoneCountry, ...rest } = req.body;
  if (phone !== undefined) {
    if (phone) {
      await authService.assertPhoneFree(phone, user._id);
      user.phone = phone;
      user.phoneCountry = phoneCountry;
    } else {
      user.phone = undefined;
      user.phoneCountry = undefined;
    }
  }
  Object.assign(user, rest);
  await user.save();
  res.json({ user: user.toPublic() });
}

// Signs out every other device (tokenVersion) and keeps this one signed in with a fresh session.
export async function changePassword(req, res) {
  const user = await authService.changePassword(req.auth.userId, req.body);
  const { tenant } = await authService.getSession(user._id);
  sendSession(res, { user, tenant });
}

export async function checkAvailability(req, res) {
  res.json(await authService.checkAvailability(req.body));
}

export async function forgotPassword(req, res) {
  await authService.forgotPassword(req.body.email);
  res.json({ message: 'If an account exists for this email, a reset link has been sent' });
}

export async function resetPassword(req, res) {
  await authService.resetPassword(req.body);
  res.json({ message: 'Password updated' });
}
