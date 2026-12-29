/**
 * 헉스핏 쇼핑몰 — 화면 주소(#/…) 라우터, 헤더 · 검색창 · 하단 탭, 찜 버튼
 */
import config from './config.js';
import { api, state, on, go, loadMe, loadCatalog, localRecent, product, errMsg } from './store.js';
import { $, $$, esc, won, ICON, toast, productImage, artBg, chosung, isChosung } from './ui.js';

const VIEWS = {
  '': () => import('./views/home.js'),
  search: () => import('./views/list.js'), c: () => import('./views/list.js'), best: () => import('./views/list.js'), new: () => import('./views/list.js'), sale: () => import('./views/list.js'),
  category: () => import('./views/category.js'), foryou: () => import('./views/foryou.js'),
  p: () => import('./views/product.js'),
  cart: () => import('./views/cart.js'), checkout: () => import('./views/checkout.js'), order: () => import('./views/order.js'),
  my: () => import('./views/my.js'), login: () => import('./views/auth.js'), signup: () => import('./views/auth.js'),
};
const NEED_LOGIN = new Set(['cart', 'checkout', 'order', 'my']);

/* ───── 아이콘 채우기 ───── */
$('[data-catmenu]').innerHTML = ICON.menu;
$('.hd__searchbtn').innerHTML = ICON.search;
$('[data-opensearch]').innerHTML = ICON.search;
$$('[data-i]').forEach((el) => el.insertAdjacentHTML('afterbegin', ICON[el.dataset.i]));

/* ───── 라우터 ───── */
export function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  return { parts: path.split('/').filter(Boolean).map(decodeURIComponent), query: new URLSearchParams(qs || '') };
}

let seq = 0, lastPath = '';
async function route() {
  const { parts, query } = parseHash();
  const name = parts[0] || '';
  closeSearch();
  if (!state.ready) await boot;
  if (NEED_LOGIN.has(name) && !state.me) {
    location.replace(`#/login?next=${encodeURIComponent(location.hash.slice(1) || '/')}`);
    return;
  }
  const loader = VIEWS[name];
  const my = ++seq;
  // 화면마다 새 #view — 이전 화면이 붙인 이벤트가 남지 않게
  const view = $('#view').cloneNode(true);
  $('#view').replaceWith(view);
  const path = parts.join('/');
  if (path !== lastPath) scrollTo(0, 0);
  lastPath = path;
  document.body.dataset.route = name || 'home';
  $$('#tabbar a').forEach((a) => a.classList.toggle('is-on', a.dataset.tab === ({ '': 'home', category: 'category', c: 'category', foryou: 'foryou', my: parts[1] === 'wish' ? 'wish' : 'my' }[name] || '')));
  $$('#gnb a').forEach((a) => a.classList.toggle('is-on', a.getAttribute('href') === '#/' + path));
  if (!loader) { view.innerHTML = '<div class="wrap page"><div class="empty"><b>페이지를 찾을 수 없어요</b><a class="btn btn--dark" href="#/">홈으로</a></div></div>'; return; }
  try {
    const mod = await loader();
    if (my !== seq) return;
    await mod.render(view, parts, query, () => my !== seq);
  } catch (e) {
    console.error(e);
    if (my === seq) view.innerHTML = `<div class="wrap page"><div class="empty"><b>화면을 불러오지 못했어요</b><p>${esc(errMsg(e))}</p><button class="btn btn--dark" onclick="location.reload()">다시 시도</button></div></div>`;
  }
}
addEventListener('hashchange', route);
on('reroute', route);

/* ───── 헤더 ───── */
function renderGnb() {
  $('#gnb').innerHTML = [
    ...Object.entries(state.cats).map(([k, v]) => `<a href="#/c/${k}">${esc(v)}</a>`),
    '<span class="gnb__sep"></span><a href="#/best">BEST</a><a href="#/new">NEW</a><a href="#/sale" class="gnb__sale">SALE</a><a href="#/foryou" class="gnb__foryou">' + ICON.spark + '추천</a>',
  ].join('');
}
on('me', () => {
  const b = $('#cartBadge');
  b.hidden = !state.cart;
  b.textContent = state.cart > 99 ? '99+' : state.cart;
});

/* ───── 검색창 ───── */
const form = $('#searchForm'), input = $('#q'), panel = $('#searchPanel');
let popular = null, recoTags = null;

async function recentList() {
  if (!state.me) return localRecent.get();
  const d = await api('/me/searches').catch(() => ({ items: [] }));
  return d.items.map((x) => x.q);
}

async function panelIdle() {
  const [recent] = await Promise.all([
    recentList(),
    popular ? null : api('/popular').then((d) => { popular = d.items; }).catch(() => { popular = []; }),
    recoTags ? null : api('/reco').then((d) => { recoTags = d.personalized ? d.tags.map((t) => t.tag) : d.trendTags; }).catch(() => { recoTags = []; }),
  ]);
  if (input.value.trim()) return;
  panel.innerHTML = `
    ${recent.length ? `<section class="sp__sec"><div class="sp__head"><b>최근 검색어</b><button type="button" data-clear-recent>전체삭제</button></div>
      <div class="chips">${recent.map((q) => `<span class="chip chip--x"><a href="#/search?q=${encodeURIComponent(q)}" data-q="${esc(q)}">${esc(q)}</a><button type="button" data-del-recent="${esc(q)}" aria-label="${esc(q)} 삭제">${ICON.close}</button></span>`).join('')}</div></section>` : ''}
    ${recoTags?.length ? `<section class="sp__sec"><div class="sp__head"><b>${state.me && recoTags.length ? `${esc(state.me.name)}님 추천 태그` : '지금 많이 찾는 태그'}</b>${state.me ? '<a href="#/my/interest">분석 보기</a>' : ''}</div>
      <div class="chips">${recoTags.slice(0, 10).map((t) => `<a class="chip chip--tag" href="#/search?tag=${encodeURIComponent(t)}">#${esc(t)}</a>`).join('')}</div></section>` : ''}
    ${popular?.length ? `<section class="sp__sec"><div class="sp__head"><b>인기 검색어</b><span class="sp__sub">최근 7일</span></div>
      <ol class="rank">${popular.map((x, i) => `<li><a href="#/search?q=${encodeURIComponent(x.q)}"><em>${i + 1}</em><span>${esc(x.q)}</span>${x.change == null ? '<i class="rk rk--new">NEW</i>' : x.change > 0 ? `<i class="rk rk--up">${ICON.up}${x.change}</i>` : x.change < 0 ? `<i class="rk rk--down">${ICON.down}${-x.change}</i>` : '<i class="rk">-</i>'}</a></li>`).join('')}</ol></section>` : ''}`;
}

function panelSuggest(q) {
  const s = q.toLowerCase().replace(/\s+/g, '');
  const cho = isChosung(s);
  const hit = (txt) => { const t = txt.toLowerCase().replace(/\s+/g, ''); return cho ? chosung(t).includes(s) : t.includes(s); };
  const tags = {};
  for (const p of state.catalog) for (const t of p.tags) if (hit(t)) tags[t] = (tags[t] || 0) + 1;
  const tagList = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const prods = state.catalog.filter((p) => hit(p.name) || p.tags.some(hit)).sort((a, b) => b.sold - a.sold).slice(0, 6);
  const mark = (name) => (cho ? esc(name) : esc(name).replace(new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), (m) => `<mark>${m}</mark>`));
  panel.innerHTML = `
    <a class="sp__go" href="#/search?q=${encodeURIComponent(q)}">${ICON.search}<span><b>‘${esc(q)}’</b> 검색</span></a>
    ${tagList.length ? `<div class="sp__tags">${tagList.map(([t, n]) => `<a class="chip chip--tag" href="#/search?tag=${encodeURIComponent(t)}">#${esc(t)} <i>${n}</i></a>`).join('')}</div>` : ''}
    ${prods.length ? `<ul class="sp__prods">${prods.map((p) => `<li><a href="#/p/${p.id}"><span class="sp__thumb" style="--bg:${artBg(p)}">${productImage(p)}</span><span class="sp__pname">${mark(p.name)}</span><b>${won(p.sale)}원</b></a></li>`).join('')}</ul>` : '<p class="sp__none">일치하는 상품이 없어요. 검색하면 비슷한 상품을 찾아 드려요.</p>'}`;
}

function openSearch() {
  panel.hidden = false;
  document.body.classList.add('is-searching');
  input.value.trim() ? panelSuggest(input.value.trim()) : panelIdle();
}
function closeSearch() {
  panel.hidden = true;
  document.body.classList.remove('is-searching');
  input.blur();
}
input.addEventListener('focus', openSearch);
input.addEventListener('input', () => { const v = input.value.trim(); v ? panelSuggest(v) : panelIdle(); });
input.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSearch(); });
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const q = input.value.trim();
  if (!q) return;
  go(`#/search?q=${encodeURIComponent(q)}`);
});
$('[data-opensearch]').addEventListener('click', () => { input.focus(); openSearch(); });
document.addEventListener('pointerdown', (e) => { if (!panel.hidden && !form.contains(e.target) && !e.target.closest('[data-opensearch]')) closeSearch(); });
panel.addEventListener('click', async (e) => {
  const del = e.target.closest('[data-del-recent]'), clr = e.target.closest('[data-clear-recent]');
  if (!del && !clr) return;
  e.preventDefault();
  const q = del ? del.dataset.delRecent : '';
  if (state.me) await api('/me/searches', { method: 'DELETE', body: { q } }).catch(() => {});
  else localRecent.remove(q);
  panelIdle();
});
on('searched', (q) => { if (!state.me && q) localRecent.add(q); input.value = q || ''; recoTags = null; });
on('me', () => { recoTags = null; });

/* ───── 찜 (모든 화면 공통) ───── */
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-wish]');
  if (!b) return;
  e.preventDefault();
  if (!state.me) { toast('로그인하고 찜해 보세요.', { action: '로그인', href: `#/login?next=${encodeURIComponent(location.hash.slice(1))}` }); return; }
  const id = Number(b.dataset.wish);
  try {
    const d = await api('/wish', { method: 'POST', body: { product_id: id } });
    d.on ? state.wish.add(id) : state.wish.delete(id);
    $$(`[data-wish="${id}"]`).forEach((x) => { x.classList.toggle('is-on', d.on); x.setAttribute('aria-pressed', d.on); x.innerHTML = (d.on ? ICON.heartFill : ICON.heart) + (x.dataset.label != null ? `<span>${d.on ? '찜 완료' : '찜'}</span>` : ''); });
    toast(d.on ? '찜 목록에 담았어요.' : '찜을 해제했어요.', d.on ? { action: '찜 목록', href: '#/my/wish' } : {});
  } catch (err) { toast(errMsg(err)); }
});

$('[data-catmenu]').addEventListener('click', () => go('#/category'));

/* ───── 푸터 ───── */
const SAMPLES = [
  ['음식점', 'https://rest.herks.co.kr'], ['헤어샵', 'https://hair.herks.co.kr'], ['보험', 'https://ins.herks.co.kr'], ['병·의원', 'https://hospital.herks.co.kr'],
  ['제조업', 'https://factory.herks.co.kr'], ['카센터', 'https://car.herks.co.kr'], ['인테리어', 'https://interior.herks.co.kr'], ['학원', 'https://academy.herks.co.kr'],
  ['세무회계', 'https://tax.herks.co.kr'], ['헬스장', 'https://gym.herks.co.kr'], ['네일샵', 'https://nail.herks.co.kr'], ['부동산', 'https://realty.herks.co.kr'],
  ['건설사', 'https://const.herks.co.kr'], ['아파트분양', 'https://apt.herks.co.kr'],
];
const b = config.biz;
$('#ft').innerHTML = `<div class="wrap">
  <div class="ft__top"><a href="#/" class="logo logo--ft"><b>HERKS</b><span>FIT</span></a>
    <nav class="ft__links"><a href="/terms">이용약관</a><a href="/privacy"><b>개인정보처리방침</b></a><a href="#/my/orders">주문조회</a><a href="/admin/">관리자</a></nav></div>
  <div class="ft__cols">
    <div><b class="ft__h">고객센터</b><p class="ft__tel">${esc(config.cs.phone)}</p><p>${esc(config.cs.hours)}</p><p>${esc(config.cs.email)}</p></div>
    <div><b class="ft__h">배송 · 교환 · 반품</b><p>5만원 이상 무료배송 (기본 ${won(config.shipFee)}원)</p><p>평일 14시 전 결제 시 당일 출고</p><p>상품 수령 후 7일 안에 교환 · 반품 신청</p></div>
    <div><b class="ft__h">사업자 정보</b><p>상호 ${esc(b.name)} · 대표 ${esc(b.ceo)}</p><p>사업자등록번호 ${esc(b.no)} · 통신판매업 ${esc(b.mailOrder)}</p><p>주소 ${esc(b.address)}</p></div>
  </div>
  <p class="ft__notice">이 사이트는 <a href="https://herks.co.kr" target="_blank" rel="noopener">herks</a>의 <b>쇼핑몰 제작 샘플</b>입니다. 실제로 상품을 판매하지 않으며, 결제는 토스페이먼츠 <b>테스트 환경</b>이라 돈이 나가지 않습니다. 상품 사진은 저작권 없는(CC0) 이미지입니다.</p>
  <p class="ft__samples">다른 업종 샘플 · ${SAMPLES.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join(' · ')}</p>
  <p class="ft__copy">© 2025 herks. 홈페이지 · 쇼핑몰 제작 문의 <a href="https://herks.co.kr/#contact" target="_blank" rel="noopener">herks.co.kr</a></p>
</div>`;

/* ───── 시작 ───── */
const boot = (async () => {
  await Promise.all([loadMe(), loadCatalog().catch(() => {})]);
  renderGnb();
  state.ready = true;
})();
route();

