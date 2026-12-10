import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import env from './config/env.js';
import routes from './routes.js';
import { UPLOAD_ROOT, useCloudinary } from './utils/storage.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { notFound, errorHandler } from './middleware/error.js';
import { stripeWebhook } from './modules/billing/webhook.js';

const app = express();

app.set('trust proxy', 1); // behind a proxy in production (Vercel / Nginx)
app.use(helmet());
app.use(cors({ origin: env.clientUrl, credentials: true }));
// Stripe webhooks need the raw body for signature verification — mounted before express.json().
app.post('/api/billing/webhook', express.raw({ type: 'application/json', limit: '1mb' }), stripeWebhook);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
if (!env.isProd && env.nodeEnv !== 'test') app.use(morgan('dev'));

// Uploaded images: local disk in dev. With Cloudinary, images are served from res.cloudinary.com.
if (!useCloudinary) app.use('/uploads', express.static(UPLOAD_ROOT, { maxAge: '7d', fallthrough: false }));
app.use('/api', apiLimiter, routes);

app.use(notFound);
app.use(errorHandler);

export default app;
