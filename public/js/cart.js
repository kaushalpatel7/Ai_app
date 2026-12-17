let config = { demoPayments: false, freeShippingOver: 199 };

function render() {
  const items = Cart.get();
  const el = $('#app');
  if (!items.length) { el.innerHTML = '<div class="empty"><h2>Your cart is empty</h2><a class="btn" href="/shop">Start shopping</a></div>'; return; }
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const shipping = subtotal >= config.freeShippingOver ? 0 : 15;
  el.innerHTML = `<div class="cart-wrap">
    <div class="panel"><h1 style="margin-top:0">Your cart</h1>
      ${params.get('cancelled') ? '<div class="notice">Payment was cancelled. Your cart is still here.</div>' : ''}
      <table><thead><tr><th></th><th>Product</th><th>Price</th><th>Qty</th><th>Total</th><th></th></tr></thead><tbody>
      ${items.map((i) => `<tr>
        <td><img class="thumb" src="${esc(i.image || '')}" alt=""></td>
        <td><a href="/product?slug=${encodeURIComponent(i.slug)}">${esc(i.title)}</a></td>
        <td>${money(i.price)}</td>
        <td><input type="number" min="1" max="${Math.min(i.stock || 20, 20)}" value="${i.qty}" data-qty="${esc(i.id)}" style="width:75px"></td>
        <td>${money(i.price * i.qty)}</td>
        <td><button class="btn-ghost btn-sm" data-rm="${esc(i.id)}">✕</button></td></tr>`).join('')}
      </tbody></table></div>
    <aside class="panel"><h3 style="margin-top:0">Order summary</h3>
      <div class="sum-row"><span>Subtotal</span><span>${money(subtotal)}</span></div>
      <div class="sum-row"><span>Shipping</span><span>${shipping ? money(shipping) : 'Free'}</span></div>
      ${shipping ? `<p class="muted" style="font-size:.85rem">Add ${money(config.freeShippingOver - subtotal)} more for free shipping.</p>` : ''}
      <div class="sum-row total"><span>Total</span><span>${money(subtotal + shipping)}</span></div>
      <button id="checkout" style="width:100%;margin-top:1rem">Checkout securely</button>
      <div class="err" id="err"></div>
      ${config.demoPayments ? '<div class="notice">Demo payment mode: no real card is charged. Add Stripe test keys in .env to use Stripe Checkout.</div>' : '<p class="muted" style="font-size:.8rem">Payments are processed by Stripe.</p>'}
    </aside></div>`;
}

$('#app').addEventListener('change', (e) => { if (e.target.dataset.qty) { Cart.setQty(e.target.dataset.qty, Number(e.target.value)); render(); } });
$('#app').addEventListener('click', async (e) => {
  if (e.target.dataset.rm) { Cart.remove(e.target.dataset.rm); render(); return; }
  if (e.target.id !== 'checkout') return;
  if (!(await authReady)) { location.href = '/login?next=/cart'; return; }
  e.target.disabled = true; e.target.textContent = 'Redirecting to payment…';
  try {
    const { url } = await api('/orders/checkout', { method: 'POST', body: { items: Cart.get().map((i) => ({ productId: i.id, qty: i.qty })) } });
    location.href = url;
  } catch (err) {
    $('#err').textContent = err.message;
    e.target.disabled = false; e.target.textContent = 'Checkout securely';
  }
});

api('/config').then((c) => { config = c; }).finally(render);
