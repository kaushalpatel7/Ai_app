const state = Object.fromEntries(['q', 'category', 'group', 'type', 'tag', 'sort', 'inStock', 'page'].map((k) => [k, params.get(k) || '']));
const title = state.q ? `Search: “${state.q}”` : state.category || state.type || state.group || (state.tag ? 'Featured' : 'All products');
$('#title').textContent = title;
document.title = `${title} | Helous Hobby`;
$('#sort').value = state.sort || 'newest';
$('#instock').checked = state.inStock === '1';

const go = (patch) => { location.search = qs({ ...state, page: '', ...patch }); };
$('#sort').onchange = (e) => go({ sort: e.target.value });
$('#instock').onchange = (e) => go({ inStock: e.target.checked ? '1' : '' });

(async () => {
  const [{ categories, types }, data] = await Promise.all([api('/products/meta'), api(`/products?${qs({ ...state, limit: 24 })}`)]);
  const f = (label, patch, on) => `<a class="${on ? 'on' : ''}" href="/shop?${qs(patch)}">${esc(label)}</a>`;
  const groups = ['Sports Cards', 'Trading Cards'];
  $('#filters').innerHTML = f('All products', {}, !state.category && !state.group && !state.type && !state.tag && !state.q)
    + groups.map((g) => `<h4>${g}</h4>` + categories.filter((c) => c.group === g)
      .map((c) => `<a class="${state.category === c.category ? 'on' : ''}" href="/shop?${qs({ category: c.category })}">${esc(c.category)}<span>${c.count}</span></a>`).join('')).join('')
    + '<h4>Product type</h4>' + types.sort().map((t) => f(t, { type: t }, state.type === t)).join('');
  $('#count').textContent = `${data.total} products`;
  const grid = $('#grid');
  grid.innerHTML = data.items.map(productCard).join('') || '<div class="empty">No products match. Try another filter.</div>';
  bindAddButtons(grid, data.items);
  $('#pager').innerHTML = data.pages > 1 ? Array.from({ length: data.pages }, (_, i) => `<button class="${data.page === i + 1 ? 'on' : ''}" data-p="${i + 1}">${i + 1}</button>`).join('') : '';
  $('#pager').onclick = (e) => e.target.dataset.p && go({ page: e.target.dataset.p, sort: state.sort, inStock: state.inStock });
})();
