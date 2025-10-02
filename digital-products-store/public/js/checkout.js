// public/js/checkout.js
let STRIPE;
let PAYPAL_CLIENT_ID;

async function initCheckout() {
  const cfg = await API.getConfig();
  PAYPAL_CLIENT_ID = cfg.paypalClientId;

  // Load Stripe
  if (cfg.stripePublicKey && window.Stripe) {
    STRIPE = Stripe(cfg.stripePublicKey);
  }

  // Render cart items + totals (client-side preview only)
  const cart = Cart.readCart();
  const products = (await API.listProducts()).products;
  const map = Object.fromEntries(products.map(p => [p.id, p]));
  const tbody = document.getElementById('cartBody');
  const rows = cart.map(item => {
    const p = map[item.productId];
    return `<tr><td>${p?.title || 'Unknown'}</td><td>${item.quantity}</td><td>$${((p?.price_cents||0)/100).toFixed(2)}</td></tr>`
  }).join('');
  tbody.innerHTML = rows || `<tr><td colspan="3">Your cart is empty.</td></tr>`;
  const total = cart.reduce((sum, it)=> sum + (map[it.productId]?.price_cents||0)*it.quantity, 0);
  document.getElementById('total').textContent = `$${(total/100).toFixed(2)}`;

  // Stripe button
  document.getElementById('stripeBtn')?.addEventListener('click', async () => {
    const email = (document.getElementById('email')?.value || '').trim();
    const { id, error } = await API.createStripeSession(cart, email);
    if (error) return alert(error);
    const { error: redirectErr } = await STRIPE.redirectToCheckout({ sessionId: id });
    if (redirectErr) alert(redirectErr.message);
  });

  // PayPal Buttons
  if (PAYPAL_CLIENT_ID) {
    const s = document.createElement('script');
    s.src = `https://www.paypal.com/sdk/js?client-id=${PAYPAL_CLIENT_ID}&currency=USD`;
    s.onload = () => {
      paypal.Buttons({
        createOrder: async () => {
          const email = (document.getElementById('email')?.value || '').trim();
          const { id, error } = await API.paypalCreateOrder(cart, email);
          if (error) throw new Error(error);
          return id;
        },
        onApprove: async (data) => {
          const email = (document.getElementById('email')?.value || '').trim();
          const { orderId, links, error } = await API.paypalCapture(data.orderID, cart, email);
          if (error) return alert(error);
          Cart.clearCart();
          renderLinks(links, orderId);
        },
        onError: (err) => alert('PayPal error: ' + err.message)
      }).render('#paypalButtons');
    };
    document.body.appendChild(s);
  }
}

function renderLinks(links, orderId) {
  const box = document.getElementById('postPurchase');
  if (!box) return;
  box.innerHTML = `
    <div class="notice">
      <h3>Order #${orderId} complete</h3>
      <p>Your download links (one-time, 24h):</p>
      <ul>${links.map(l => `<li><a href="${l}" target="_blank" rel="noopener">${l}</a></li>`).join('')}</ul>
    </div>
  `;
}

document.addEventListener('DOMContentLoaded', initCheckout);
