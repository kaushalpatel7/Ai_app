(async () => {
  const u = await authReady;
  if (!u) { location.href = '/login?next=/account'; return; }
  const { orders } = await api('/orders/mine');
  $('#app').innerHTML = `<div style="padding:2rem 0">
    <div class="row" style="justify-content:space-between"><div><h1 style="margin:0">My account</h1><p class="muted">${esc(u.name)} · ${esc(u.email)}${u.role === 'admin' ? ' · <a href="/admin" style="color:var(--accent)">Admin panel</a>' : ''}</p></div>
    <button class="btn-ghost" id="logout">Sign out</button></div>
    <div class="panel"><h2 style="margin-top:0">Order history</h2>
    ${orders.length ? `<table><thead><tr><th>Order</th><th>Date</th><th>Items</th><th>Total</th><th>Status</th></tr></thead><tbody>
      ${orders.map((o) => `<tr><td>#${o._id.slice(-8).toUpperCase()}</td><td>${new Date(o.createdAt).toLocaleDateString()}</td>
      <td>${o.items.map((i) => `${i.qty} × ${esc(i.title)}`).join('<br>')}</td><td>${money(o.total)}</td><td><span class="status ${o.status}">${o.status}</span></td></tr>`).join('')}
      </tbody></table>` : '<p class="muted">No orders yet.</p>'}</div></div>`;
  $('#logout').onclick = logout;
})();
