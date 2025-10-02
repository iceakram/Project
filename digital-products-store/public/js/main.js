// public/js/main.js
async function renderNav() {
  const nav = document.querySelector('.nav');
  if (!nav) return;
  let me;
  try { me = (await API.me()).user; } catch {}
  nav.innerHTML = `
    <a class="brand" href="/">DigiStore</a>
    <a href="/account.html">Account</a>
    <a href="/cart.html">Cart (<span id="cartCount">${Cart.readCart().reduce((a,c)=>a+c.quantity,0)}</span>)</a>
    <span class="spacer"></span>
    ${me ? `<span>Hi, ${me.name}</span> <button class="btn" id="logoutBtn">Logout</button>` :
            `<a class="btn" href="/login.html">Login</a> <a class="btn" href="/signup.html">Sign up</a>`}
  `;
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) logoutBtn.onclick = async () => { await API.logout(); location.reload(); };
}

async function renderHome() {
  const el = document.getElementById('products');
  if (!el) return;
  const { products } = await API.listProducts();
  el.innerHTML = products.map(p => `
    <div class="card">
      <img src="${p.preview_image_url || 'https://picsum.photos/seed/'+p.id+'/600/400'}" alt="${p.title}">
      <div class="pad">
        <div class="badge">${p.category || 'Digital'}</div>
        <h3>${p.title}</h3>
        <div class="price">$${(p.price_cents/100).toFixed(2)}</div>
        <a class="btn primary" href="/product.html?id=${p.id}">View</a>
      </div>
    </div>
  `).join('');
}

document.addEventListener('DOMContentLoaded', () => {
  renderNav();
  renderHome();
});
