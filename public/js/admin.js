const A = { tab: 'dashboard', page: 1, q: '', category: '', status: '', items: [] };
const CATEGORIES = [...SPORTS, ...TCG, 'Entertainment', 'Other'];
const TYPES = ['', 'Hobby Box', 'Blaster Box', 'Retail Box', 'Mega Box', 'Tin', 'Booster Box', 'Booster Bundle', 'Elite Trainer Box', 'Booster Pack', 'Single Card'];
const opts = (list, sel) => list.map((v) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(v || '—')}</option>`).join('');

async function init() {
  const u = await authReady;
  if (!u) { location.href = '/login?next=/admin'; return; }
  if (u.role !== 'admin') { $('#app').innerHTML = '<div class="empty"><h2>Admins only</h2><p>Your account does not have admin access.</p></div>'; return; }
  $('#app').innerHTML = `<div class="admin"><nav>
      ${['dashboard', 'products', 'orders', 'users'].map((t) => `<a data-tab="${t}">${t[0].toUpperCase() + t.slice(1)}</a>`).join('')}
      <a href="/">← Store</a></nav><div id="pane"></div></div>
    <dialog id="dlg"></dialog>`;
  $('.admin nav').onclick = (e) => { if (e.target.dataset.tab) show(e.target.dataset.tab); };
  show('dashboard');
}

function show(tab) {
  A.tab = tab;
  $$('.admin nav a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
  ({ dashboard, products, orders, users })[tab]();
}

async function dashboard() {
  const s = await api('/admin/stats');
  $('#pane').innerHTML = `<h1 style="margin-top:0">Dashboard</h1><div class="stats">
    <div><span class="muted">Revenue</span><b>${money(s.revenue)}</b></div><div><span class="muted">Orders</span><b>${s.orders}</b></div>
    <div><span class="muted">Products</span><b>${s.products}</b></div><div><span class="muted">Out of stock</span><b>${s.outOfStock}</b></div>
    <div><span class="muted">Customers</span><b>${s.users}</b></div></div>
    <div class="row"><button data-go="products">Manage products</button><button class="btn-ghost" data-go="orders">View orders</button></div>`;
  $('#pane').onclick = (e) => e.target.dataset.go && show(e.target.dataset.go);
}

// ---------- Products ----------
async function products() {
  const d = await api(`/admin/products?${qs({ q: A.q, category: A.category, status: A.status, page: A.page, limit: 50 })}`);
  A.items = d.items;
  $('#pane').innerHTML = `<div class="row" style="justify-content:space-between"><h1 style="margin:0">Products <span class="muted" style="font-size:1rem">(${d.total})</span></h1><button id="new">+ Add product</button></div>
    <div class="row"><input id="q" placeholder="Search title…" value="${esc(A.q)}" style="flex:1;min-width:200px">
      <select id="fcat"><option value="">All categories</option>${opts(CATEGORIES, A.category)}</select>
      <select id="fstatus">${opts(['', 'active', 'hidden', 'out'], A.status).replace('>—<', '>Any status<').replace('>out<', '>out of stock<')}</select></div>
    <div class="row"><select id="bulk-action"><option value="">Bulk action…</option><option value="show">Show in store</option><option value="hide">Hide from store</option>
      <option value="stock">Set stock to…</option><option value="discount">Discount %…</option><option value="clear-discount">Remove discount</option><option value="category">Move to category…</option><option value="delete">Delete</option></select>
      <button class="btn-ghost btn-sm" id="bulk-go">Apply to selected</button></div>
    <div class="panel" style="padding:0;overflow:auto"><table><thead><tr><th><input type="checkbox" id="all" style="width:auto"></th><th></th><th>Title</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th></th></tr></thead><tbody>
    ${d.items.map((p) => `<tr><td><input type="checkbox" class="sel" value="${p._id}" style="width:auto"></td>
      <td><img class="thumb" src="${esc(p.images[0] || '')}" alt=""></td>
      <td><a href="/product?slug=${encodeURIComponent(p.slug)}" target="_blank">${esc(p.title)}</a></td><td>${esc(p.category)}</td>
      <td>${p.price > 0 ? money(p.price) : 'TBA'}${p.compareAtPrice ? `<br><s class="muted">${money(p.compareAtPrice)}</s>` : ''}</td>
      <td><input type="number" min="0" value="${p.stock}" data-stock="${p._id}" style="width:80px"></td>
      <td><span class="status ${p.active ? 'paid' : 'cancelled'}">${p.active ? 'active' : 'hidden'}</span></td>
      <td style="white-space:nowrap"><button class="btn-sm btn-ghost" data-edit="${p._id}">Edit</button> <button class="btn-sm btn-danger" data-del="${p._id}">Delete</button></td></tr>`).join('')
      || '<tr><td colspan="8" class="empty">No products found.</td></tr>'}</tbody></table></div>
    <div class="pager">${Array.from({ length: d.pages }, (_, i) => `<button class="${d.page === i + 1 ? 'on' : ''}" data-page="${i + 1}">${i + 1}</button>`).join('')}</div>`;

  let t;
  $('#q').oninput = (e) => { clearTimeout(t); t = setTimeout(() => { A.q = e.target.value; A.page = 1; products().then(() => { $('#q').focus(); $('#q').setSelectionRange(A.q.length, A.q.length); }); }, 350); };
  $('#fcat').onchange = (e) => { A.category = e.target.value; A.page = 1; products(); };
  $('#fstatus').onchange = (e) => { A.status = e.target.value; A.page = 1; products(); };
  $('#all').onchange = (e) => $$('.sel').forEach((c) => (c.checked = e.target.checked));
  $('#new').onclick = () => editProduct(null);
  $('#bulk-go').onclick = bulk;
  $('#pane').onclick = async (e) => {
    const { edit, del, page } = e.target.dataset;
    if (page) { A.page = Number(page); products(); }
    if (edit) editProduct(A.items.find((p) => p._id === edit));
    if (del && confirm('Delete this product permanently?')) { await api(`/admin/products/${del}`, { method: 'DELETE' }); toast('Product deleted'); products(); }
  };
  $('#pane').onchange = async (e) => {
    const id = e.target.dataset.stock;
    if (!id) return;
    await api(`/admin/products/${id}`, { method: 'PUT', body: { stock: Number(e.target.value) } });
    toast('Stock updated');
  };
}

async function bulk() {
  const ids = $$('.sel:checked').map((c) => c.value);
  const action = $('#bulk-action').value;
  if (!ids.length || !action) { toast('Pick products and an action'); return; }
  let value;
  if (action === 'stock') value = prompt('New stock quantity for selected products:');
  if (action === 'discount') value = prompt('Discount percent (e.g. 15):');
  if (action === 'category') value = prompt(`Category name:\n${CATEGORIES.join(', ')}`);
  if (['stock', 'discount', 'category'].includes(action) && (value == null || value === '')) return;
  if (action === 'delete' && !confirm(`Delete ${ids.length} products permanently?`)) return;
  try { const r = await api('/admin/products/bulk', { method: 'POST', body: { ids, action, value } }); toast(`Updated ${r.count} products`); products(); }
  catch (e) { alert(e.message); }
}

function editProduct(p) {
  const v = p || { title: '', price: '', compareAtPrice: '', stock: 0, category: 'Pokemon', group: 'Trading Cards', productType: '', images: [], tags: [], description: '', active: true };
  const dlg = $('#dlg');
  dlg.innerHTML = `<form method="dialog" id="pform"><h2 style="margin-top:0">${p ? 'Edit product' : 'Add product'}</h2>
    <div class="form-grid">
      <div class="full"><label>Title</label><input name="title" required value="${esc(v.title)}"></div>
      <div><label>Price (CAD). Use 0 for "coming soon"</label><input name="price" type="number" step="0.01" min="0" required value="${v.price}"></div>
      <div><label>Compare-at price (shows as sale)</label><input name="compareAtPrice" type="number" step="0.01" min="0" value="${v.compareAtPrice ?? ''}"></div>
      <div><label>Stock</label><input name="stock" type="number" min="0" value="${v.stock}"></div>
      <div><label>Group</label><select name="group">${opts(['Sports Cards', 'Trading Cards', 'Other'], v.group)}</select></div>
      <div><label>Category</label><select name="category">${opts(CATEGORIES, v.category)}</select></div>
      <div><label>Product type</label><select name="productType">${opts(TYPES, v.productType || '')}</select></div>
      <div class="full"><label>Image URLs (one per line, first is the main image)</label><textarea name="images" rows="3">${esc(v.images.join('\n'))}</textarea></div>
      <div class="full"><label>Tags (comma separated, e.g. banner-hockey)</label><input name="tags" value="${esc(v.tags.join(', '))}"></div>
      <div class="full"><label>Description (HTML allowed)</label><textarea name="description" rows="6">${esc(v.description)}</textarea></div>
      ${p ? `<div class="full"><label>URL slug</label><input name="slug" value="${esc(v.slug)}"></div>` : ''}
    </div>
    <label class="check"><input type="checkbox" name="active" ${v.active ? 'checked' : ''}> Visible in store</label>
    <div class="err" id="perr"></div>
    <div class="row" style="justify-content:flex-end;margin-top:1rem"><button type="button" class="btn-ghost" id="cancel">Cancel</button><button type="submit">Save</button></div></form>`;
  dlg.showModal();
  $('#cancel').onclick = () => dlg.close();
  $('#pform').onsubmit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    body.active = e.target.active.checked;
    try {
      await api(p ? `/admin/products/${p._id}` : '/admin/products', { method: p ? 'PUT' : 'POST', body });
      dlg.close(); toast(p ? 'Product saved' : 'Product added'); products();
    } catch (err) { $('#perr').textContent = err.message; }
  };
}

// ---------- Orders ----------
async function orders() {
  const { orders: list } = await api('/admin/orders');
  $('#pane').innerHTML = `<h1 style="margin-top:0">Orders</h1><div class="panel" style="padding:0;overflow:auto"><table>
    <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead><tbody>
    ${list.map((o) => `<tr><td>#${o._id.slice(-8).toUpperCase()}</td><td>${new Date(o.createdAt).toLocaleString()}</td>
      <td>${esc(o.user?.name || 'Deleted user')}<br><span class="muted">${esc(o.user?.email || '')}</span></td>
      <td>${o.items.map((i) => `${i.qty} × ${esc(i.title)}`).join('<br>')}</td><td>${money(o.total)}</td><td>${esc(o.paymentProvider || '')}</td>
      <td><select data-order="${o._id}">${opts(['paid', 'shipped', 'delivered', 'cancelled'], o.status)}</select></td></tr>`).join('')
      || '<tr><td colspan="7" class="empty">No orders yet.</td></tr>'}</tbody></table></div>`;
  $('#pane').onchange = async (e) => {
    if (!e.target.dataset.order) return;
    await api(`/admin/orders/${e.target.dataset.order}`, { method: 'PATCH', body: { status: e.target.value } });
    toast('Order updated');
  };
}

// ---------- Users ----------
async function users() {
  const { users: list } = await api('/admin/users');
  $('#pane').innerHTML = `<h1 style="margin-top:0">Users</h1><div class="panel" style="padding:0;overflow:auto"><table>
    <thead><tr><th>Name</th><th>Email</th><th>Joined</th><th>Role</th></tr></thead><tbody>
    ${list.map((u) => `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${new Date(u.createdAt).toLocaleDateString()}</td>
      <td>${u._id === currentUser.id ? '<span class="status paid">admin (you)</span>' : `<select data-user="${u._id}">${opts(['customer', 'admin'], u.role)}</select>`}</td></tr>`).join('')}
    </tbody></table></div>`;
  $('#pane').onchange = async (e) => {
    if (!e.target.dataset.user) return;
    try { await api(`/admin/users/${e.target.dataset.user}`, { method: 'PATCH', body: { role: e.target.value } }); toast('Role updated'); }
    catch (err) { alert(err.message); }
  };
}

init();
