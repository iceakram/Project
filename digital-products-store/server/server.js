// server/server.js
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
dotenv.config();

import { init as initDB } from './db.js';
import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js';
import paymentsRoutes from './routes/payments.js';
import ordersRoutes from './routes/orders.js';
import adminRoutes from './routes/admin.js';
import downloadRoutes from './routes/download.js';
import stripeWebhook from './webhooks/stripe.js';

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = process.env.PORT || 3000;

// Security + JSON
app.use(helmet({
  contentSecurityPolicy: false // keep simple for demo; adjust CSP if needed
}));
app.use(cors({
  origin: process.env.CORS_ORIGIN?.split(',') || true,
  credentials: true
}));
app.use(cookieParser());

// Stripe webhook needs raw body; mount BEFORE json body parser
app.use('/api/webhooks', stripeWebhook);

// Body parsing
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));

// Rate limit: auth endpoints
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100, standardHeaders: true, legacyHeaders: false });
app.use('/api/auth', authLimiter);

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/download', downloadRoutes);

// Serve frontend (static)
app.use(express.static(path.join(__dirname, '..', 'public')));

// Bootstrap DB + start
initDB();
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
