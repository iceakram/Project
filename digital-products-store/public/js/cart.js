// public/js/cart.js
// Cart stored in localStorage; authoritative pricing done on server
const CART_KEY = 'cart_v1';

function readCart() {
  try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch { return []; }
}
function writeCart(items) {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
}
function addToCart(productId, quantity=1) {
  const cart = readCart();
  const idx = cart.findIndex(i => i.productId === productId);
  if (idx >= 0) cart[idx].quantity = Math.min(99, cart[idx].quantity + quantity);
  else cart.push({ productId, quantity });
  writeCart(cart);
}
function setQty(productId, quantity) {
  const cart = readCart().map(i => i.productId === productId ? { ...i, quantity } : i)
                         .filter(i => i.quantity > 0);
  writeCart(cart);
}
function clearCart(){ writeCart([]); }

window.Cart = { readCart, writeCart, addToCart, setQty, clearCart };
