// server/webhooks/stripe.js
// Stripe webhook to record checkout completion (idempotent with confirm endpoint)
import express from 'express';
import Stripe from 'stripe';
import { db, getCartPricing } from '../db.js';
import { generateToken, sha256, hoursFromNow } from '../utils/tokens.js';
import { sendDownloadEmail } from '../utils/email.js';

const router = express.Router();

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

router.post('/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('Stripe webhook signature error:', err.message);
    return res.status(400).send(\`Webhook Error: \${err.message}\`);
  }

  db.prepare(\`INSERT INTO payment_events (provider, event_type, payload_json) VALUES (?,?,?)\`)
    .run('stripe', event.type, JSON.stringify(event));

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    await fulfillStripeSession(session);
  }

  res.json({ received: true });
});

async function fulfillStripeSession(session) {
  // Guard against duplicates: if order already exists for this session, skip
  const existing = db.prepare(\`SELECT id FROM orders WHERE provider_session_id=?\`).get(session.id);
  if (existing) return;

  // Recover metadata we sent for items + user (email stored on session/customer_details)
  const email = session.customer_details?.email || session.customer_email;
  const userId = session.metadata?.userId ? Number(session.metadata.userId) : null;
  const rawItems = session.metadata?.items ? JSON.parse(session.metadata.items) : [];
  const { total_cents, currency, detailed } = getCartPricing(rawItems);

  // Create order
  const order = db.prepare(\`
    INSERT INTO orders (user_id, email, total_cents, currency, payment_provider, payment_status, provider_session_id, provider_payment_id)
    VALUES (?,?,?,?,?,?,?,?)
  \`).run(userId, email, total_cents, currency, 'stripe', 'paid', session.id, session.payment_intent);

  // Create order items
  const insertItem = db.prepare(\`
    INSERT INTO order_items (order_id, product_id, quantity, price_cents, title, file_path)
    VALUES (?,?,?,?,?,?)
  \`);
  detailed.forEach((d) => insertItem.run(order.lastInsertRowid, d.id, d.quantity, d.price_cents, d.title, db.prepare(\`SELECT file_path FROM products WHERE id=?\`).get(d.id).file_path));

  // Generate one-time tokens per item & email links
  const items = db.prepare(\`SELECT id FROM order_items WHERE order_id=?\`).all(order.lastInsertRowid);
  const links = items.map((it) => {
    const t = generateToken(24);
    const h = sha256(t);
    const exp = hoursFromNow(24);
    db.prepare(\`INSERT INTO download_tokens (order_item_id, token_hash, expires_at, max_uses, used_count) VALUES (?,?,?,?,0)\`)
      .run(it.id, h, exp, 1);
    return \`\${process.env.PUBLIC_BASE_URL}/api/download/\${t}\`;
  });

  await sendDownloadEmail({ to: email, orderId: order.lastInsertRowid, links });
}

export default router;
