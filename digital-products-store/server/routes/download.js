// server/routes/download.js
import express from 'express';
import path from 'path';
import fs from 'fs';
import { db } from '../db.js';
import { sha256 } from '../utils/tokens.js';

const router = express.Router();

// One-time secure download by token
router.get('/:token', (req, res) => {
  const { token } = req.params;
  const tokenHash = sha256(token);
  const row = db.prepare(\`
    SELECT dt.*, oi.file_path FROM download_tokens dt
    JOIN order_items oi ON oi.id = dt.order_item_id
    WHERE dt.token_hash=?
  \`).get(tokenHash);

  if (!row) return res.status(404).send('Invalid or expired link');
  if (row.used_count >= row.max_uses) return res.status(410).send('Link already used');
  if (new Date(row.expires_at) < new Date()) return res.status(410).send('Link expired');

  const abs = path.resolve(path.join(process.cwd(), 'storage', 'products', row.file_path));
  if (!abs.startsWith(path.resolve(path.join(process.cwd(), 'storage', 'products')))) {
    return res.status(400).send('Invalid path');
  }
  if (!fs.existsSync(abs)) return res.status(404).send('File not found');

  // Mark used BEFORE streaming (simple approach; for production, use transaction + temp token)
  db.prepare(\`UPDATE download_tokens SET used_count = used_count + 1 WHERE id=?\`).run(row.id);

  res.download(abs); // sets headers for attachment
});

export default router;
