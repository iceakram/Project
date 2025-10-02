// server/routes/admin.js
import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { db } from '../db.js';
import { adminOnly, authRequired } from '../middleware/auth.js';
import { nonEmpty } from '../utils/validation.js';

const router = express.Router();
const upload = multer({ dest: path.join(process.cwd(), 'storage', 'products') });

// Admin: add product (file upload + optional preview image URL)
router.post('/products', authRequired, adminOnly, upload.single('file'), (req, res) => {
  const { title, description, price_cents, category, preview_image_url } = req.body || {};
  if (!nonEmpty(title, 3, 200) || !nonEmpty(description, 10, 5000) || !req.file) {
    return res.status(400).json({ error: 'Invalid input or missing file' });
  }
  const fileName = path.basename(req.file.filename); // stored in storage/products/<filename>
  const price = Number.parseInt(price_cents, 10);
  if (!Number.isFinite(price) || price < 0) return res.status(400).json({ error: 'Invalid price' });

  const info = db.prepare(\`
    INSERT INTO products (title, description, price_cents, category, preview_image_url, file_path)
    VALUES (?,?,?,?,?,?)
  \`).run(title.trim(), description.trim(), price, category || null, preview_image_url || null, fileName);

  res.json({ id: info.lastInsertRowid });
});

// Admin: list orders
router.get('/orders', authRequired, adminOnly, (_req, res) => {
  const orders = db.prepare(\`SELECT * FROM orders ORDER BY created_at DESC\`).all();
  res.json({ orders });
});

// Admin: basic metrics
router.get('/metrics', authRequired, adminOnly, (_req, res) => {
  const users = db.prepare(\`SELECT COUNT(*) as c FROM users\`).get().c;
  const products = db.prepare(\`SELECT COUNT(*) as c FROM products\`).get().c;
  const revenue = db.prepare(\`SELECT COALESCE(SUM(total_cents),0) as s FROM orders WHERE payment_status='paid'\`).get().s;
  res.json({ users, products, revenue_cents: revenue });
});

// Admin: delete product
router.delete('/products/:id', authRequired, adminOnly, (req, res) => {
  const p = db.prepare(\`SELECT * FROM products WHERE id=?\`).get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Not found' });
  // Optionally delete binary file
  const abs = path.join(process.cwd(), 'storage', 'products', p.file_path);
  try { if (fs.existsSync(abs)) fs.unlinkSync(abs); } catch {}
  db.prepare(\`DELETE FROM products WHERE id=?\`).run(req.params.id);
  res.json({ ok: true });
});

export default router;
