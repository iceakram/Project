// server/routes/orders.js
import express from 'express';
import { db } from '../db.js';
import { authRequired } from '../middleware/auth.js';
import { generateToken, sha256, hoursFromNow } from '../utils/tokens.js';

const router = express.Router();

// User's order history
router.get('/me', authRequired, (req, res) => {
  const orders = db.prepare(\`SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC\`).all(req.user.id);
  const items = db.prepare(\`SELECT * FROM order_items WHERE order_id=?\`);
  const withItems = orders.map(o => ({ ...o, items: items.all(o.id) }));
  res.json({ orders: withItems });
});

// Generate a new one-time download token for an owned order item
router.post('/me/:orderItemId/new-token', authRequired, (req, res) => {
  const { orderItemId } = req.params;
  const item = db.prepare(\`
    SELECT oi.*, o.user_id FROM order_items oi
    JOIN orders o ON o.id=oi.order_id WHERE oi.id=?
  \`).get(orderItemId);
  if (!item || item.user_id !== req.user.id) return res.status(404).json({ error: 'Not found' });
  const token = generateToken(24);
  const hash = sha256(token);
  const expires = hoursFromNow(24);
  db.prepare(\`INSERT INTO download_tokens (order_item_id, token_hash, expires_at, max_uses, used_count)
              VALUES (?,?,?,?,0)\`).run(item.id, hash, expires, 1);
  const link = \`\${process.env.PUBLIC_BASE_URL}/api/download/\${token}\`;
  res.json({ link, expires_at: expires });
});

export default router;
