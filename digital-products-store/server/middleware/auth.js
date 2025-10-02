// server/middleware/auth.js
import jwt from 'jsonwebtoken';

export function signJWT(user) {
  const payload = { id: user.id, email: user.email, is_admin: !!user.is_admin };
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '7d' });
}

// Parse Bearer token or cookie `token`. Attaches req.user if valid.
export function authOptional(req, _res, next) {
  const token = (req.headers.authorization?.replace('Bearer ', '')) || req.cookies?.token;
  if (!token) return next();
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
  } catch {}
  return next();
}

export function authRequired(req, res, next) {
  const token = (req.headers.authorization?.replace('Bearer ', '')) || req.cookies?.token;
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function adminOnly(req, res, next) {
  if (!req.user?.is_admin) return res.status(403).json({ error: 'Forbidden' });
  next();
}
