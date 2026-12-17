(async () => {
  const el = $('#app');
  let p;
  try { ({ product: p } = await api(`/products/${encodeURIComponent(params.get('slug') || '')}`)); }
  catch { el.innerHTML = '<div class="empty"><h2>Product not found</h2><a class="btn" href="/shop">Back to shop</a></div>'; return; }
  document.title = `${p.title} | Helous Hobby`;
  const stockText = p.price <= 0 ? 'Price and release date coming soon.' : p.stock > 0 ? `In stock${p.stock <= 5 ? `: only ${p.stock} left` : ''}` : 'Sold out';
  el.innerHTML = `<div class="pdp">
    <div class="gallery"><div class="main"><img id="main-img" src="${esc(p.images[0] || '')}" alt="${esc(p.title)}"></div>
      <div class="thumbs">${p.images.map((src, i) => `<img src="${esc(src)}" class="${i ? '' : 'on'}" alt="">`).join('')}</div></div>
    <div>
      <div class="crumbs"><a href="/shop?${qs({ group: p.group })}">${esc(p.group)}</a> / <a href="/shop?${qs({ category: p.category })}">${esc(p.category)}</a></div>
      <h1>${esc(p.title)}</h1>
      ${priceHtml(p)}
      <p class="muted">${esc(stockText)}</p>
      <div class="qty"><input id="qty" type="number" min="1" max="${Math.min(p.stock, 20)}" value="1" ${purchasable(p) ? '' : 'disabled'}>
        <button id="add" ${purchasable(p) ? '' : 'disabled'}>Add to cart</button>
        <button id="buy" class="btn-ghost" ${purchasable(p) ? '' : 'disabled'}>Buy now</button></div>
      <div class="notice">🚚 Free shipping across Canada on orders over $199.</div>
      <div class="desc" id="desc"></div>
    </div></div>`;
  // Description HTML is sanitized on the server when saved.
  $('#desc').innerHTML = p.description || '';
  $('.thumbs').onclick = (e) => {
    if (e.target.tagName !== 'IMG') return;
    $('#main-img').src = e.target.src;
    $$('.thumbs img').forEach((i) => i.classList.toggle('on', i === e.target));
  };
  const qty = () => Math.max(1, Number($('#qty').value) || 1);
  $('#add').onclick = () => Cart.add(p, qty());
  $('#buy').onclick = () => { Cart.add(p, qty()); location.href = '/cart'; };
})();
