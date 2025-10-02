// server/routes/payments.js
import express from 'express';
import Stripe from 'stripe';
import paypalSDK from '@paypal/checkout-server-sdk';
import { db, getCartPricing } from '../db.js';
import { authOptional } from '../middleware/auth.js';
import { generateToken, sha256, hoursFromNow } from '../utils/tokens.js';
import { sendDownloadEmail } from '../utils/email.js';

const router = express.Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// PayPal environment
function paypalClient() {
  const env = process.env.PAYPAL_ENV === 'live'
    ? new paypalSDK.core.LiveEnvironment(process.env.PAYPAL_CLIENT_ID, process.env.PAYPAL_CLIENT_SECRET)
    : new paypalSDK.core.SandboxEnvironment(process.env.PAYPAL_CLIENT_ID, process.env.PAYPAL_CLIENT_SECRET);
  return new paypalSDK.core.PayPalHttpClient(env);
}

// Public config for frontend SDKs
router.get('/config', (_req, res) => {
  res.json({
    stripePublicKey: process.env.STRIPE_PUBLIC_KEY,
    paypalClientId: process.env.PAYPAL_CLIENT_ID,
    currency: 'usd'
  });
});

// Create Stripe Checkout Session
router.post('/stripe/create-checkout-session', authOptional, async (req, res) => {
  try {
    const items = req.body?.items || [];
    const { total_cents, currency, detailed } = getCartPricing(items);

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: detailed.map((d) => ({
        price_data: {
          currency,
          product_data: { name: d.title },
          unit_amount: d.price_cents
        },
        quantity: d.quantity
      })),
      success_url: \`\${process.env.PUBLIC_BASE_URL}/checkout_success.html?session_id={CHECKOUT_SESSION_ID}\`,
      cancel_url: \`\${process.env.PUBLIC_BASE_URL}/checkout.html\`,
      customer_email: req.user?.email || req.body?.email,
      metadata: {
        userId: req.user?.id || '',
        items: JSON.stringify(items)
      }
    });

    res.json({ id: session.id });
  } catch (e) {
    console.error(e);
    res.status(400).json({ error: 'Unable to create Stripe session' });
  }
});

// Confirm Stripe payment after redirect (also generates tokens if webhook not yet processed)
router.get('/stripe/confirm', async (req, res) => {
  const { session_id } = req.query;
  try {
    const session = await stripe.checkout.sessions.retrieve(session_id);
    if (session.payment_status !== 'paid') return res.status(400).json({ error: 'Payment not completed' });

    // Idempotency: if we already created an order for this session, reuse tokens
    let order = db.prepare(\`SELECT * FROM orders WHERE provider_session_id=?\`).get(session.id);
    if (!order) {
      // Create order same as webhook
      const email = session.customer_details?.email || session.customer_email;
      const userId = session.metadata?.userId ? Number(session.metadata.userId) : null;
      const rawItems = session.metadata?.items ? JSON.parse(session.metadata.items) : [];
      const { total_cents, currency, detailed } = getCartPricing(rawItems);

      const info = db.prepare(\`
        INSERT INTO orders (user_id, email, total_cents, currency, payment_provider, payment_status, provider_session_id, provider_payment_id)
        VALUES (?,?,?,?,?,?,?,?)
      \`).run(userId, email, total_cents, currency, 'stripe', 'paid', session.id, session.payment_intent);

      const insertItem = db.prepare(\`
        INSERT INTO order_items (order_id, product_id, quantity, price_cents, title, file_path)
        VALUES (?,?,?,?,?,?)
      \`);
      detailed.forEach((d) => insertItem.run(info.lastInsertRowid, d.id, d.quantity, d.price_cents, d.title, db.prepare(\`SELECT file_path FROM products WHERE id=?\`).get(d.id).file_path));

      order = db.prepare(\`SELECT * FROM orders WHERE id=?\`).get(info.lastInsertRowid);
    }

    // Create new tokens for immediate download
    const items = db.prepare(\`SELECT id FROM order_items WHERE order_id=?\`).all(order.id);
    const links = items.map((it) => {
      const t = generateToken(24);
      const h = sha256(t);
      const exp = hoursFromNow(24);
      db.prepare(\`INSERT INTO download_tokens (order_item_id, token_hash, expires_at, max_uses, used_count) VALUES (?,?,?,?,0)\`)
        .run(it.id, h, exp, 1);
      return \`\${process.env.PUBLIC_BASE_URL}/api/download/\${t}\`;
    });

    // Fire-and-forget email
    sendDownloadEmail({ to: order.email, orderId: order.id, links }).catch(console.error);

    res.json({ orderId: order.id, links });
  } catch (e) {
    console.error(e);
    res.status(400).json({ error: 'Unable to confirm payment' });
  }
});

// PayPal: create order
router.post('/paypal/create-order', authOptional, async (req, res) => {
  try {
    const items = req.body?.items || [];
    const { total_cents, currency } = getCartPricing(items);
    const request = new paypalSDK.orders.OrdersCreateRequest();
    request.prefer('return=representation');
    request.requestBody({
      intent: 'CAPTURE',
      purchase_units: [{
        amount: {
          currency_code: currency.toUpperCase(),
          value: (total_cents / 100).toFixed(2)
        }
      }],
      payer: {
        email_address: req.user?.email || req.body?.email
      }
    });
    const client = paypalClient();
    const order = await client.execute(request);
    res.json({ id: order.result.id });
  } catch (e) {
    console.error(e);
    res.status(400).json({ error: 'Unable to create PayPal order' });
  }
});

// PayPal: capture (called by frontend after approval)
router.post('/paypal/capture', authOptional, async (req, res) => {
  try {
    const { orderID, items } = req.body || {};
    const { total_cents, currency, detailed } = getCartPricing(items);
    const client = paypalClient();
    const request = new paypalSDK.orders.OrdersCaptureRequest(orderID);
    request.requestBody({});
    const capture = await client.execute(request);

    const status = capture.result.status;
    const email = capture.result.payer?.email_address || req.user?.email || req.body?.email;
    if (status !== 'COMPLETED') return res.status(400).json({ error: 'Payment not completed' });

    // Create order
    const info = db.prepare(\`
      INSERT INTO orders (user_id, email, total_cents, currency, payment_provider, payment_status, provider_session_id, provider_payment_id)
      VALUES (?,?,?,?,?,?,?,?)
    \`).run(req.user?.id || null, email, total_cents, currency, 'paypal', 'paid', orderID, capture.result.purchase_units?.[0]?.payments?.captures?.[0]?.id || null);

    const insertItem = db.prepare(\`
      INSERT INTO order_items (order_id, product_id, quantity, price_cents, title, file_path)
      VALUES (?,?,?,?,?,?)
    \`);
    detailed.forEach((d) => insertItem.run(info.lastInsertRowid, d.id, d.quantity, d.price_cents, d.title, db.prepare(\`SELECT file_path FROM products WHERE id=?\`).get(d.id).file_path));

    // Tokens + email
    const itemsRows = db.prepare(\`SELECT id FROM order_items WHERE order_id=?\`).all(info.lastInsertRowid);
    const links = itemsRows.map((it) => {
      const t = generateToken(24);
      const h = sha256(t);
      const exp = hoursFromNow(24);
      db.prepare(\`INSERT INTO download_tokens (order_item_id, token_hash, expires_at, max_uses, used_count) VALUES (?,?,?,?,0)\`)
        .run(it.id, h, exp, 1);
      return \`\${process.env.PUBLIC_BASE_URL}/api/download/\${t}\`;
    });

    sendDownloadEmail({ to: email, orderId: info.lastInsertRowid, links }).catch(console.error);

    res.json({ orderId: info.lastInsertRowid, links });
  } catch (e) {
    console.error(e);
    res.status(400).json({ error: 'Unable to capture PayPal order' });
  }
});

export default router;
