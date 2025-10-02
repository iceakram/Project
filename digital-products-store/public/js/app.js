const API = {
  async get(path) { const res = await fetch(path, { headers: headers() }); if (!res.ok) throw new Error(await res.text()); return res.json(); },
  async post(path, body) { const res = await fetch(path, { method: 'POST', headers: headers(), body: JSON.stringify(body) }); if (!res.ok) throw new Error(await res.text()); return res.json(); }
};
function headers(){ const h = {'Content-Type':'application/json'}; const t = localStorage.getItem('token'); if (t) h['Authorization'] = 'Bearer '+t; return h; }
function formatPrice(cents){ return '$' + (cents/100).toFixed(2); }
function toast(msg){ let el=document.createElement('div'); el.className='toast'; el.textContent=msg; document.body.appendChild(el); setTimeout(()=>el.remove(),2000); }
const CART_KEY='cart_items'; function getCart(){ try{return JSON.parse(localStorage.getItem(CART_KEY)||'[]')}catch{return[]} } function setCart(items){ localStorage.setItem(CART_KEY, JSON.stringify(items)); updateCartCount(); }
function addToCart(product, quantity=1){ const cart=getCart(); const ex=cart.find(c=>c.productId===product.id); if(ex) ex.quantity+=quantity; else cart.push({ productId:product.id, title:product.title, price_cents:product.price_cents, image_url:product.image_url, quantity}); setCart(cart); toast('Added to cart'); }
function removeFromCart(productId){ setCart(getCart().filter(c=>c.productId!==productId)); }
function updateCartCount(){ const el=document.querySelector('[data-cart-count]'); if(el){ const total=getCart().reduce((s,i)=>s+i.quantity,0); el.textContent=total; } } updateCartCount();
function setAuth(token,user){ localStorage.setItem('token',token); localStorage.setItem('user',JSON.stringify(user)); }
function getUser(){ try { return JSON.parse(localStorage.getItem('user')||'null'); } catch { return null; } }
function logout(){ localStorage.removeItem('token'); localStorage.removeItem('user'); location.reload(); }
