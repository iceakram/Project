// server/routes/products.js
import express from 'express';
import { db } from '../db.js';
import { toInt } from '../utils/validation.js';

const router = express.Router();

// List products (optionally by category)
router.get('/', (req, res) => {
  const { category, q } = req.query;
  let rows;
  if (q) {
    rows = db.prepare(\`SELECT id, title, description, price_cents, currency, category, preview_image_url, created_at
                       FROM products WHERE title LIKE ? OR description LIKE ?
                       ORDER BY created_at DESC\`).all(\`%\${q}%\`, \`%\${q}%\`);
  } else if (category) {
    rows = db.prepare(\`SELECT id, title, description, price_cents, currency, category, preview_image_url, created_at
                       FROM products WHERE category=?
                       ORDER BY created_at DESC\`).all(category);
  } else {
    rows = db.prepare(\`SELECT id, title, description, price_cents, currency, category, preview_image_url, created_at
                       FROM products ORDER BY created_at DESC\`).all();
  }
  res.json({ products: rows });
});

// Get one product
router.get('/:id', (req, res) => {
  const id = toInt(req.params.id);
  const row = db.prepare(\`SELECT id, title, description, price_cents, currency, category, preview_image_url, created_at
                          FROM products WHERE id=?\`).get(id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json({ product: row });
});

export default router;
