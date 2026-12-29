import { api, state, product, emit, go } from '../store.js';
import { $, $$, esc, won, ICON, grid, sheet, empty, skeleton } from '../ui.js';

const SORTS = { rec: '추천순', best: '판매순', new: '신상품순', low: '낮은 가격순', high: '높은 가격순', review: '후기 많은순', discount: '할인율순' };
const PRICES = [[0, 10000, '1만원 이하'], [10000, 20000, '1만원대'], [20000, 30000, '2만원대'], [30000, 0, '3만원 이상']];
const PAGE = 24;
let lastLogged = '';

const TITLES = { best: ['BEST', '지금 가장 많이 팔리는 상품'], new: ['NEW', '최근 2주 사이 들어온 신상품'], sale: ['SALE', '정가보다 35% 넘게 싼 상품'] };

export async function render(view, parts, query, gone) {
  const kind = parts[0];
  const q = query.get('q') || '', tag = query.get('tag') || '';
  const p = new URLSearchParams();
  for (const k of ['q', 'tag', 'color', 'size', 'min', 'max', 'sort']) if (query.get(k)) p.set(k, query.get(k));
  const cat = kind === 'c' ? parts[1] : query.get('cat') || '';
  if (cat) p.set('cat', cat);
  if (kind === 'sale' || query.get('sale') === '1') p.set('sale', '1');
  if (kind === 'best' && !p.get('sort')) p.set('sort', 'best');
  if (kind === 'new' && !p.get('sort')) p.set('sort', 'new');
  const term = q || tag;
  if (kind === 'search' && term && term !== lastLogged) { p.set('log', '1'); lastLogged = term; }
  if (kind === 'search') emit('searched', q);

  const title = kind === 'search'
    ? (q ? `<h1 class="list__title">‘${esc(q)}’ <span>검색 결과</span></h1>` : tag ? `<h1 class="list__title"><span class="list__hash">#</span>${esc(tag)}</h1>` : '<h1 class="list__title">전체 상품</h1>')
    : kind === 'c' ? `<h1 class="list__title">${esc(state.cats[cat] || '카테고리')}</h1>`
      : `<h1 class="list__title">${TITLES[kind][0]} <span>${TITLES[kind][1]}</span></h1>`;

  view.innerHTML = `<div class="wrap page list">
    ${kind === 'c' ? `<nav class="crumb"><a href="#/">홈</a>${ICON.chev}<span>${esc(state.cats[cat] || '')}</span></nav>` : ''}
    ${title}
    <div id="listInfo"></div>
    <div class="filters" id="filters"></div>
    <div id="listGrid">${skeleton(8)}</div>
  </div>`;

  const r = await api('/search?' + p.toString());
  if (gone()) return;
  const items = r.ids.map(product).filter(Boolean);
  const cur = Object.fromEntries(query);
  const link = (patch) => {
    const n = new URLSearchParams(query);
    for (const [k, v] of Object.entries(patch)) v ? n.set(k, v) : n.delete(k);
    return `#/${parts.join('/')}${n.toString() ? '?' + n : ''}`;
  };

  // 검색어 해석 · 연관 태그
  const pr = r.parsed;
  const understood = kind === 'search' && q && (pr.tags.length || pr.colors.length || pr.maxPrice);
  $('#listInfo').innerHTML = `
    ${understood ? `<div class="parsed">${ICON.spark}<span>이렇게 찾았어요</span>${pr.tags.map((t) => `<b>#${esc(t)}</b>`).join('')}${pr.colors.map((c) => `<b class="parsed__c">색상 ${esc(c)}</b>`).join('')}${pr.maxPrice ? `<b class="parsed__c">${won(pr.maxPrice)}원 이하</b>` : ''}</div>` : ''}
    ${r.relaxed ? '<p class="notice">모든 단어가 들어간 상품이 없어서, 일부 단어가 맞는 상품을 보여 드려요.</p>' : ''}
    ${r.related.length ? `<div class="related"><span>연관 태그</span><div class="chips chips--scroll">${r.related.map((t) => `<a class="chip chip--tag" href="#/search?tag=${encodeURIComponent(t)}">#${esc(t)}</a>`).join('')}</div></div>` : ''}`;

  // 필터 줄
  const active = [];
  if (kind === 'search' && cat) active.push(['cat', state.cats[cat]]);
  if (cur.color) active.push(['color', cur.color]);
  if (cur.size) active.push(['size', cur.size]);
  if (cur.min || cur.max) active.push(['min', `${cur.min ? won(cur.min) : 0}원 ~ ${cur.max ? won(cur.max) + '원' : ''}`]);
  if (kind !== 'sale' && cur.sale) active.push(['sale', '세일만']);
  $('#filters').innerHTML = `<div class="filters__row">
      <span class="filters__count">상품 <b>${r.total}</b>개</span>
      <button class="fbtn" data-f="sort">${SORTS[p.get('sort') || 'rec']} ▾</button>
      ${kind === 'search' ? `<button class="fbtn${cat ? ' is-on' : ''}" data-f="cat">카테고리 ▾</button>` : ''}
      <button class="fbtn${cur.min || cur.max ? ' is-on' : ''}" data-f="price">가격 ▾</button>
      <button class="fbtn${cur.color ? ' is-on' : ''}" data-f="color">색상 ▾</button>
      <button class="fbtn${cur.size ? ' is-on' : ''}" data-f="size">사이즈 ▾</button>
      ${kind !== 'sale' ? `<a class="fbtn${cur.sale ? ' is-on' : ''}" href="${link({ sale: cur.sale ? '' : '1' })}">세일만</a>` : ''}
    </div>
    ${active.length ? `<div class="chips">${active.map(([k, v]) => `<a class="chip chip--x chip--on" href="${link(k === 'min' ? { min: '', max: '' } : { [k]: '' })}">${esc(v)} ${ICON.close}</a>`).join('')}<a class="chip chip--reset" href="${link({ cat: '', color: '', size: '', min: '', max: '', sale: '' })}">초기화</a></div>` : ''}`;

  $('#filters').addEventListener('click', (e) => {
    const b = e.target.closest('[data-f]');
    if (!b) return;
    const f = b.dataset.f;
    let html = '';
    if (f === 'sort') html = `<div class="opt-list">${Object.entries(SORTS).map(([k, v]) => `<a href="${link({ sort: k === 'rec' ? '' : k })}" class="${(p.get('sort') || 'rec') === k ? 'is-on' : ''}">${v}</a>`).join('')}</div>`;
    if (f === 'cat') html = `<div class="opt-list"><a href="${link({ cat: '' })}" class="${cat ? '' : 'is-on'}">전체</a>${Object.entries(state.cats).map(([k, v]) => `<a href="${link({ cat: k })}" class="${cat === k ? 'is-on' : ''}">${esc(v)} <i>${r.facets.cat[k] || 0}</i></a>`).join('')}</div>`;
    if (f === 'price') html = `<div class="opt-list">${PRICES.map(([a, z, l]) => `<a href="${link({ min: a || '', max: z ? z - 1 : '' })}">${l}</a>`).join('')}</div>
      <form class="price-form" data-price><input type="number" name="min" placeholder="최소" value="${esc(cur.min || '')}" inputmode="numeric"> ~ <input type="number" name="max" placeholder="최대" value="${esc(cur.max || '')}" inputmode="numeric"><button class="btn btn--dark btn--sm">적용</button></form>`;
    if (f === 'color') {
      const all = new Map();
      for (const x of state.catalog) for (const c of x.colors) all.set(c.n, c.h);
      html = `<div class="swatches">${[...all].map(([n, h]) => `<a href="${link({ color: cur.color === n ? '' : n })}" class="swatch${cur.color === n ? ' is-on' : ''}"><i style="background:${h}"></i>${esc(n)} <em>${r.facets.color[n] || 0}</em></a>`).join('')}</div>`;
    }
    if (f === 'size') html = `<div class="sizes">${['S', 'M', 'L', 'XL', 'FREE'].map((z) => `<a href="${link({ size: cur.size === z ? '' : z })}" class="size${cur.size === z ? ' is-on' : ''}">${z}</a>`).join('')}</div><p class="hint">FREE 사이즈 상품은 모든 사이즈 필터에 함께 나와요.</p>`;
    const d = sheet(html, { title: { sort: '정렬', cat: '카테고리', price: '가격', color: '색상', size: '사이즈' }[f], cls: 'sheet--sm' });
    d.addEventListener('click', (ev) => { if (ev.target.closest('a')) d.close(); });
    $('[data-price]', d)?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      d.close();
      go(link({ min: fd.get('min') || '', max: fd.get('max') || '' }));
    });
  });

  // 결과
  const box = $('#listGrid');
  if (!items.length) {
    box.innerHTML = empty(kind === 'search' ? '찾는 상품이 없어요' : '상품이 없어요', kind === 'search' ? '띄어쓰기를 바꾸거나 다른 말로 검색해 보세요. 예: 후드, 청바지, 검정 니트' : '조건을 바꿔 보세요.', `<div class="chips chips--center">${['후드티', '와이드', '니트', '패딩', '슬랙스'].map((t) => `<a class="chip chip--tag" href="#/search?tag=${t}">#${t}</a>`).join('')}</div>`);
    return;
  }
  let shown = 0;
  const more = () => {
    const next = items.slice(shown, shown + PAGE);
    shown += next.length;
    const g = $('.grid', box) || (box.innerHTML = '<div class="grid"></div>', $('.grid', box));
    g.insertAdjacentHTML('beforeend', grid(next, { rank: kind === 'best' }).replace(/^<div class="grid">|<\/div>$/g, ''));
    if (kind === 'best') $$('.card__rank', g).forEach((el, i) => { el.textContent = i + 1; });
    $('.more', box)?.remove();
    if (shown < items.length) {
      box.insertAdjacentHTML('beforeend', `<button class="btn btn--line more">더보기 (${shown} / ${items.length})</button>`);
      $('.more', box).addEventListener('click', more);
    }
  };
  box.innerHTML = '';
  more();
}
