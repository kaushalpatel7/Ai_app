// Shared helpers: API calls, cart (localStorage), header/footer, product cards.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => `$${Number(n).toFixed(2)} CAD`;
const params = new URLSearchParams(location.search);
const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v != null)).toString();

async function api(path, opts = {}) {
  const method = opts.method || 'GET';
  const res = await fetch(`/api${path}`, {
    method,
    headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(opts.body || {}),
    credentials: 'same-origin',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { status: res.status });
  return data;
}

// ---- auth state ----
let currentUser = null;
const authReady = api('/auth/me').then((d) => (currentUser = d.user)).catch(() => null);

// ---- cart ----
const Cart = {
  get: () => { try { return JSON.parse(localStorage.getItem('cart')) || []; } catch { return []; } },
  save(items) { localStorage.setItem('cart', JSON.stringify(items)); updateCartBadge(); },
  add(p, qty = 1) {
    const items = Cart.get();
    const ex = items.find((i) => i.id === p._id);
    const max = Math.min(p.stock, 20);
    if (ex) ex.qty = Math.min(ex.qty + qty, max);
    else items.push({ id: p._id, slug: p.slug, title: p.title, price: p.price, image: p.images?.[0], qty: Math.min(qty, max), stock: p.stock });
    Cart.save(items);
    toast('Added to cart');
  },
  setQty(id, qty) { Cart.save(Cart.get().map((i) => (i.id === id ? { ...i, qty: Math.max(1, Math.min(qty, i.stock || 20, 20)) } : i))); },
  remove(id) { Cart.save(Cart.get().filter((i) => i.id !== id)); },
  clear() { Cart.save([]); },
  count: () => Cart.get().reduce((s, i) => s + i.qty, 0),
};
function updateCartBadge() { const b = $('#cart-count'); if (b) { const n = Cart.count(); b.textContent = n; b.hidden = !n; } }

function toast(msg) {
  let t = $('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.append(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2200);
}

// ---- product helpers ----
const purchasable = (p) => p.price > 0 && p.stock > 0;
function productBadge(p) {
  if (p.price <= 0) return '<span class="tag soon">Coming soon</span>';
  if (p.stock <= 0) return '<span class="tag out">Sold out</span>';
  if (p.compareAtPrice > p.price) return '<span class="tag">Sale</span>';
  return '';
}
function priceHtml(p) {
  if (p.price <= 0) return '<span class="price">Price TBA</span>';
  return `<span class="price">${money(p.price)}${p.compareAtPrice > p.price ? `<s>${money(p.compareAtPrice)}</s>` : ''}</span>`;
}
function productCard(p) {
  return `<article class="card">
    <a href="/product?slug=${encodeURIComponent(p.slug)}" class="img">${productBadge(p)}<img loading="lazy" src="${esc(p.images?.[0] || '')}" alt="${esc(p.title)}"></a>
    <div class="body">
      <a href="/product?slug=${encodeURIComponent(p.slug)}"><h3>${esc(p.title)}</h3></a>
      ${priceHtml(p)}
      <button class="btn-sm" data-add="${esc(p._id)}" ${purchasable(p) ? '' : 'disabled'}>${p.price <= 0 ? 'Coming soon' : p.stock <= 0 ? 'Sold out' : 'Add to cart'}</button>
    </div></article>`;
}
// Wires "Add to cart" buttons in a container to the given product list.
function bindAddButtons(container, products) {
  container.addEventListener('click', (e) => {
    const id = e.target.closest('[data-add]')?.dataset.add;
    const p = id && products.find((x) => x._id === id);
    if (p) Cart.add(p);
  });
}

// ---- layout ----
const SPORTS = ['Hockey', 'Baseball', 'Football', 'Basketball', 'Soccer', 'UFC & MMA', 'F1 & NASCAR', 'Wrestling', 'Golf'];
const TCG = ['Pokemon', 'One Piece', 'Yu-Gi-Oh!', 'Disney Lorcana', 'Magic: The Gathering', 'Naruto', 'Riftbound'];
const link = (o, label) => `<a href="/shop?${qs(o)}">${esc(label)}</a>`;

function renderLayout() {
  $('#header').innerHTML = `
  <div class="announce">Free shipping all over Canada on orders $199+ · Proudly Canadian 🇨🇦</div>
  <header class="site"><div class="container nav">
    <button class="burger" aria-label="Menu">☰</button>
    <a class="logo" href="/">Helous <span>Hobby</span></a>
    <nav class="menu">
      <div class="dd"><a href="/shop?group=Sports%20Cards">Sports Cards ▾</a><div class="dd-panel">
        ${SPORTS.map((c) => link({ category: c }, `${c} Cards`)).join('')}
        ${link({ group: 'Sports Cards', type: 'Hobby Box' }, 'Hobby Boxes')}${link({ group: 'Sports Cards', type: 'Blaster Box' }, 'Blaster Boxes')}
      </div></div>
      <div class="dd"><a href="/shop?group=Trading%20Cards">Trading Cards ▾</a><div class="dd-panel">
        ${TCG.map((c) => link({ category: c }, c)).join('')}
        ${link({ type: 'Booster Box' }, 'Booster Boxes')}${link({ type: 'Elite Trainer Box' }, 'Elite Trainer Boxes')}${link({ type: 'Booster Bundle' }, 'Booster Bundles')}
      </div></div>
      <div class="dd"><a href="/shop?sort=newest">New Arrivals</a></div>
      <div class="dd" id="admin-link" hidden><a href="/admin">Admin</a></div>
    </nav>
    <form class="search" action="/shop"><input name="q" type="search" placeholder="Search cards, sets, boxes…" value="${esc(params.get('q') || '')}"></form>
    <div class="icons">
      <a href="/account" id="account-link">Sign in</a>
      <a href="/cart" class="cart-link">🛒 Cart<span class="badge" id="cart-count" hidden>0</span></a>
    </div>
  </div></header>`;
  $('#footer').innerHTML = `
  <footer class="site"><div class="container">
    <div class="fgrid">
      <div><div class="logo">Helous <span>Hobby</span></div><p>Canada's spot for sports cards, Pokémon and trading card games. Sealed hobby boxes, booster boxes and pre-orders.</p></div>
      <div><h4>Sports</h4>${SPORTS.slice(0, 5).map((c) => link({ category: c }, c)).join('')}</div>
      <div><h4>Trading Cards</h4>${TCG.slice(0, 5).map((c) => link({ category: c }, c)).join('')}</div>
      <div><h4>Account</h4><a href="/account">My account</a><a href="/cart">Cart</a><a href="/login">Sign in</a><a href="/register">Create account</a></div>
    </div>
    <p style="margin-top:2rem">© ${new Date().getFullYear()} Helous Hobby. All prices in CAD.</p>
  </div></footer>`;
  $('.burger').onclick = () => $('.menu').classList.toggle('open');
  updateCartBadge();
  authReady.then((u) => {
    if (u) { $('#account-link').textContent = `Hi, ${u.name.split(' ')[0]}`; if (u.role === 'admin') $('#admin-link').hidden = false; }
  });
}

async function logout() { await api('/auth/logout', { method: 'POST', body: {} }); location.href = '/'; }

renderLayout();
