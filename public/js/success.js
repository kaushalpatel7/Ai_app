(async () => {
  const el = $('#app');
  if (!(await authReady)) { location.href = '/login'; return; }
  try {
    const { order } = await api(`/orders/${encodeURIComponent(params.get('order') || '')}/confirm`, { method: 'POST', body: {} });
    if (order.status === 'pending') throw new Error('We could not confirm your payment yet. Please refresh in a moment.');
    Cart.clear();
    el.innerHTML = `<div class="panel auth" style="max-width:560px;text-align:center"><h1>🎉 Thank you!</h1>
      <p>Your order <b>#${order._id.slice(-8).toUpperCase()}</b> is confirmed. Total paid: <b>${money(order.total)}</b>.</p>
      ${params.get('demo') ? '<div class="notice">Demo payment: no card was charged.</div>' : ''}
      <a class="btn" href="/account">View my orders</a> <a class="btn btn-ghost" href="/shop">Keep shopping</a></div>`;
  } catch (e) {
    el.innerHTML = `<div class="panel auth"><h1>Payment pending</h1><p class="err">${esc(e.message)}</p><a class="btn" href="/cart">Back to cart</a></div>`;
  }
})();
