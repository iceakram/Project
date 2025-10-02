// server/utils/tokens.js
// Secure, one-time download token generation & hashing
import crypto from 'crypto';

export function generateToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex'); // send to user
}
export function sha256(input) {
  return crypto.createHash('sha256').update(input).digest('hex'); // store in DB
}
export function hoursFromNow(h) {
  const d = new Date();
  d.setHours(d.getHours() + h);
  return d.toISOString();
}
