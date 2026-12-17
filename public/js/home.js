const BANNERS = [
  { img: 'https://heloushobby.ca/cdn/shop/files/Mega_Evolution_Delta_Reign_Showcase.png', title: 'Pokémon Mega Evolution: Delta Reign', text: 'Pre-order the newest Pokémon TCG expansion.', href: '/shop?tag=banner-delta' },
  { img: 'https://heloushobby.ca/cdn/shop/files/Pink_One_Piece_Heroines_Edition_2_Banner.png', title: 'One Piece Heroines Edition', text: 'Fresh One Piece card game drops.', href: '/shop?category=One%20Piece' },
  { img: 'https://heloushobby.ca/cdn/shop/files/Stature_Hockey_Art_Deco_Banner.png', title: 'Upper Deck Stature Hockey', text: 'Art Deco hits and rookie autographs.', href: '/shop?tag=banner-hockey' },
  { img: 'https://heloushobby.ca/cdn/shop/files/pokemon-30th.avif', title: '30th Anniversary Pokémon', text: 'Celebrate 30 years with tins, binders and boxes.', href: '/shop?tag=banner-pokemon30' },
  { img: 'https://heloushobby.ca/cdn/shop/files/ajusted.jpg', title: 'Hockey Hobby Boxes', text: 'The latest Upper Deck releases, in stock and on pre-order.', href: '/shop?category=Hockey&type=Hobby%20Box' },
];

function slideshow() {
  const hero = $('#hero');
  hero.innerHTML = BANNERS.map((b, i) => `
    <a class="slide${i ? '' : ' active'}" href="${b.href}">
      <img src="${b.img}" alt="${esc(b.title)}" ${i ? 'loading="lazy"' : ''}>
      <div class="cap"><h2>${esc(b.title)}</h2><p>${esc(b.text)}</p><span class="btn">Order Now</span></div>
    </a>`).join('') + `
    <button class="arrow prev" aria-label="Previous">‹</button><button class="arrow next" aria-label="Next">›</button>
    <div class="dots">${BANNERS.map((_, i) => `<button aria-label="Slide ${i + 1}" class="${i ? '' : 'on'}"></button>`).join('')}</div>`;
  const slides = $$('.slide', hero), dots = $$('.dots button', hero);
  let cur = 0, timer;
  const go = (n) => {
    slides[cur].classList.remove('active'); dots[cur].classList.remove('on');
    cur = (n + slides.length) % slides.length;
    slides[cur].classList.add('active'); dots[cur].classList.add('on');
    clearInterval(timer); timer = setInterval(() => go(cur + 1), 6000);
  };
  $('.prev', hero).onclick = () => go(cur - 1);
  $('.next', hero).onclick = () => go(cur + 1);
  dots.forEach((d, i) => (d.onclick = () => go(i)));
  go(0);
}

async function featured(el, query) {
  const { items } = await api(`/products?${qs({ ...query, limit: 10 })}`);
  el.innerHTML = items.map(productCard).join('') || '<p class="muted">Nothing here yet.</p>';
  bindAddButtons(el, items);
}

async function tiles() {
  const { categories } = await api('/products/meta');
  const tile = (c) => `<a class="tile" href="/shop?${qs({ category: c.category })}"><img loading="lazy" src="${esc(c.image || '')}" alt=""><span>${esc(c.category)}<small>${c.count} products</small></span></a>`;
  $('#sports-tiles').innerHTML = categories.filter((c) => c.group === 'Sports Cards').map(tile).join('');
  $('#tcg-tiles').innerHTML = categories.filter((c) => c.group === 'Trading Cards' && c.category !== 'Other').map(tile).join('');
}

slideshow();
featured($('#hockey'), { category: 'Hockey', type: 'Hobby Box', inStock: '1' });
featured($('#pokemon'), { category: 'Pokemon', inStock: '1' });
tiles();
