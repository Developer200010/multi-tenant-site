// Central place for environment variables. Node loads .env via --env-file-if-exists.
const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || '',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || '',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || '',

  // Stripe (test keys locally: sk_test_… / whsec_… from `stripe listen` or the Dashboard webhook)
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || '',
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
  // Optional: point the SDK at another host (automated tests / stripe-mock). Leave empty normally.
  stripeApiHost: process.env.STRIPE_API_HOST || '',
  stripeApiPort: process.env.STRIPE_API_PORT || '',
  stripeApiProtocol: process.env.STRIPE_API_PROTOCOL || '',

  // How long a booking that waits for online payment holds its rooms (Stripe minimum is 30).
  bookingHoldMinutes: Math.max(30, Number(process.env.BOOKING_HOLD_MINUTES) || 30),
  // Local "today" for booking date checks
  timeZone: process.env.APP_TIMEZONE || 'Europe/Rome',
};

env.isProd = env.nodeEnv === 'production';

if (env.isProd) {
  const required = ['mongoUri', 'jwtAccessSecret', 'jwtRefreshSecret'];
  const missing = required.filter((key) => !env[key]);
  if (missing.length) {
    throw new Error(`Missing required env vars: ${missing.join(', ')}`);
  }
}

export default env;
