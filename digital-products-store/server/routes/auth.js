// server/routes/auth.js
import express from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { isEmail, nonEmpty, validPassword } from '../utils/validation.js';
import { signJWT, authRequired } from '../middleware/auth.js';

const router = express.Router();

// Rate limiting is applied in server.js to /api/auth/*

router.post('/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    if (!nonEmpty(name, 2, 100) || !isEmail(email) || !validPassword(password)) {
      return res.status(400).json({ error: 'Invalid input' });
    }
    const hash = await bcrypt.hash(password, 12);
    const stmt = db.prepare(\`INSERT INTO users (name, email, password_hash) VALUES (?,?,?)\`);
    try {
      const info = stmt.run(name.trim(), email.trim().toLowerCase(), hash);
      const user = { id: info.lastInsertRowid, email, is_admin: 0 };
      const token = signJWT(user);
      res.cookie('token', token, { httpOnly: true, sameSite: 'lax', secure: !!(process.env.COOKIE_SECURE === 'true') });
      return res.json({ token, user: { id: user.id, name, email, is_admin: 0 } });
    } catch (e) {
      if (String(e.message).includes('UNIQUE')) return res.status(409).json({ error: 'Email already registered' });
      throw e;
    }
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Server error' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!isEmail(email) || !validPassword(password)) return res.status(400).json({ error: 'Invalid credentials' });
    const user = db.prepare(\`SELECT * FROM users WHERE email=?\`).get(email.trim().toLowerCase());
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
    const token = signJWT(user);
    res.cookie('token', token, { httpOnly: true, sameSite: 'lax', secure: !!(process.env.COOKIE_SECURE === 'true') });
    return res.json({ token, user: { id: user.id, name: user.name, email: user.email, is_admin: !!user.is_admin } });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Server error' });
  }
});

router.post('/logout', (_req, res) => {
  res.clearCookie('token');
  res.json({ ok: true });
});

router.get('/me', authRequired, (req, res) => {
  const user = db.prepare(\`SELECT id, name, email, is_admin, created_at FROM users WHERE id=?\`).get(req.user.id);
  return res.json({ user });
});

export default router;
