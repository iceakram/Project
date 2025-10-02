// public/js/api.js
const API = {
  async getConfig() {
    const r = await fetch('/api/payments/config');
    return r.json();
  },
  async listProducts() {
    const r = await fetch('/api/products');
    return r.json();
  },
  async getProduct(id) {
    const r = await fetch(`/api/products/${id}`);
    return r.json();
  },
  async signup(payload) {
    const r = await fetch('/api/auth/signup', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    return r.json();
  },
  async login(payload) {
    const r = await fetch('/api/auth/login', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    return r.json();
  },
  async me() { const r = await fetch('/api/auth/me'); return r.json(); },
  async logout() { const r = await fetch('/api/auth/logout',{ method:'POST' }); return r.json(); },

  // Orders
  async myOrders() { const r = await fetch('/api/orders/me'); return r.json(); },
  async newDownloadToken(orderItemId) {
    const r = await fetch(`/api/orders/me/${orderItemId}/new-token`, { method:'POST' });
    return r.json();
  },

  // Stripe
  async createStripeSession(items, email) {
    const r = await fetch('/api/payments/stripe/create-checkout-session', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ items, email })
    });
    return r.json();
  },
  async confirmStripe(sessionId) {
    const r = await fetch(`/api/payments/stripe/confirm?session_id=${encodeURIComponent(sessionId)}`);
    return r.json();
  },

  // PayPal
  async paypalCreateOrder(items, email) {
    const r = await fetch('/api/payments/paypal/create-order', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ items, email })
    });
    return r.json();
  },
  async paypalCapture(orderID, items, email) {
    const r = await fetch('/api/payments/paypal/capture', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ orderID, items, email })
    });
    return r.json();
  }
};

window.API = API;
