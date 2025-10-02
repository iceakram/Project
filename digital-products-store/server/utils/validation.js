// server/utils/validation.js
export function isEmail(s) {
  return typeof s === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
}
export function nonEmpty(s, min = 1, max = 2000) {
  return typeof s === 'string' && s.trim().length >= min && s.trim().length <= max;
}
export function validPassword(pw) {
  return typeof pw === 'string' && pw.length >= 8 && pw.length <= 100;
}
export function toInt(v, def = 0) {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : def;
}
