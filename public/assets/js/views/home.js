import { api, state, product } from '../store.js';
import { $, $$, esc, won, ICON, grid, rail, card, productImage, artBg, pct } from '../ui.js';

const SLIDES = [
  { img: 'banner/shop-winter', kicker: 'WINTER SALE — UP TO 40%', en: 'Winter,<br><i>softly.</i>', title: '겨울 아우터 최대 40%', sub: '패딩 · 코트 · 후리스를 한 번에', href: '#/c/outer', tone: 'dark' },
  { img: 'look/coat-scarf', kicker: 'NEW IN — KNIT & COAT', en: 'Layer<br><i>the cold.</i>', title: '포근한 니트 · 울 코트 신상', sub: '케이블 · 앙고라 · 터틀넥', href: '#/c/knit', tone: 'dark', pos: 'center 30%' },
  { img: 'banner/tees-hangers', kicker: 'DAILY BASICS FROM ₩4,900', en: 'Every<br><i>day basics.</i>', title: '매일 입는 기본템 4,900원부터', sub: '반팔 · 긴팔 · 나시 여러 장 쟁이기', href: '#/search?tag=기본템', tone: 'light' },
  { img: 'look/denim-walk', kicker: 'PICKED FOR YOU', en: 'Made<br><i>for you.</i>', title: '검색할수록 똑똑해지는 추천', sub: '검색 · 관심 상품을 분석해 태그로 골라 드려요', href: '#/foryou', tone: 'dark', pos: 'center 60%' },
];
const LOOKS = [
  { img: 'coat-scarf', no: '01', en: 'Grey Coat & Red Scarf', ko: '회색 코트에 빨간 머플러 한 끗', tag: '코트' },
  { img: 'denim-walk', no: '02', en: 'Autumn Denim Walk', ko: '청바지 + 워커, 가장 쉬운 데일리', tag: '데님' },
  { img: 'red-knit', no: '03', en: 'Red Knit Mood', ko: '얼굴이 환해지는 레드 니트', tag: '니트' },
  { img: 'flatlay', no: '04', en: 'Weekend Flat-lay', ko: '스니커즈에 맞춘 주말 캐주얼', tag: '캐주얼' },
  { img: 'hood-night', no: '05', en: 'Midnight Hoodie', ko: '밤 산책엔 오버핏 후드', tag: '후드티' },
  { img: 'knits', no: '06', en: 'Knit Stack', ko: '그레이 · 네이비 · 차콜 니트 쌓기', tag: '니트' },
];

function hero() {
  return `<section class="hero" aria-roledescription="carousel">
    <div class="hero__track">${SLIDES.map((s, i) => `<a class="hero__slide hero__slide--${s.tone}${i ? '' : ' is-on'}" href="${s.href}" aria-label="${s.kicker}">
      <img src="/assets/img/${s.img}.webp" alt="" ${s.pos ? `style="object-position:${s.pos}"` : ''} ${i ? 'loading="lazy"' : 'fetchpriority="high"'}>
      <div class="wrap hero__copy"><span class="hero__kicker">${s.kicker}</span><p class="hero__en">${s.en}</p><h2>${s.title}</h2><p>${s.sub}</p><span class="hero__cta">SHOP NOW ${ICON.chev}</span></div></a>`).join('')}</div>
    <div class="hero__dots">${SLIDES.map((_, i) => `<button type="button" aria-label="${i + 1}번 배너" class="${i ? '' : 'is-on'}" data-dot="${i}"></button>`).join('')}<span class="hero__count"><b>1</b> / ${SLIDES.length}</span></div>
  </section>`;
}

function bindHero(el, gone) {
  const slides = $$('.hero__slide', el), dots = $$('[data-dot]', el);
  let i = 0, timer;
  const show = (n) => {
    i = (n + slides.length) % slides.length;
    slides.forEach((s, k) => s.classList.toggle('is-on', k === i));
    dots.forEach((d, k) => d.classList.toggle('is-on', k === i));
    $('.hero__count b', el).textContent = i + 1;
  };
  const tick = () => { if (gone()) return clearInterval(timer); show(i + 1); };
  const start = () => { clearInterval(timer); timer = setInterval(tick, 4500); };
  dots.forEach((d) => d.addEventListener('click', () => { show(+d.dataset.dot); start(); }));
  // 손가락으로 넘기기
  let x0 = null;
  const hero = $('.hero', el);
  hero.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  hero.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) { show(i + (dx < 0 ? 1 : -1)); start(); } x0 = null; });
  start();
}

/** 자정(한국 시간)까지 남은 시간 */
function untilMidnight() {
  const now = Date.now() + 9 * 3600e3;
  const left = 864e5 - (now % 864e5);
  const h = Math.floor(left / 3600e3), m = Math.floor((left % 3600e3) / 60e3), s = Math.floor((left % 60e3) / 1e3);
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export async function render(view, parts, query, gone) {
  const cat = state.catalog;
  const best = [...cat].sort((a, b) => b.sold - a.sold);
  const deals = [...cat].filter((p) => p.stock > 0).sort((a, b) => pct(b) - pct(a)).slice(0, 4);
  const news = cat.filter((p) => p.isNew).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 8);
  const catRep = Object.keys(state.cats).map((k) => best.find((p) => p.cat === k && !p.images?.length) || best.find((p) => p.cat === k));
  const CAT_IMG = { outer: 'look/coat-scarf', top: 'look/tee-row', knit: 'look/knits', bottom: 'look/jeans-sit' };
  const CAT_EN = { outer: 'Outer', top: 'Tops', knit: 'Knit', bottom: 'Bottoms', skirt: 'Dress & Skirt', training: 'Active' };

  view.innerHTML = `${hero()}
  <div class="wrap">
    <section class="sec">
      <div class="sec__head"><h2><span class="sec__en">Shop by Category</span><span class="sec__ko">카테고리</span></h2></div>
      <nav class="ctiles" aria-label="카테고리 바로가기">
        ${Object.entries(state.cats).map(([k, v], i) => `<a href="#/c/${k}" class="ctile" style="--bg:${CAT_IMG[k] ? '#e9e4dc' : artBg(catRep[i])}">${CAT_IMG[k] ? `<img src="/assets/img/${CAT_IMG[k]}.webp" alt="" loading="lazy">` : productImage(catRep[i])}<span class="ctile__lbl"><b>${CAT_EN[k]}</b>${esc(v)}</span></a>`).join('')}
      </nav>
    </section>

    <section class="sec" id="forYou"><div class="reco-skel"></div></section>

    <section class="sec deal">
      <div class="sec__head"><h2><span class="sec__en">Today's Deal</span><span class="sec__ko">오늘의 타임특가 · 자정까지</span></h2><span class="deal__timer" id="dealTimer">${untilMidnight()}</span></div>
      <div class="deal__grid">${deals.map((p) => `<a class="deal__item" href="#/p/${p.id}"><span class="deal__img" style="--bg:${artBg(p)}">${productImage(p)}</span>
        <span class="deal__info"><span class="deal__name">${esc(p.name)}</span><span class="deal__price"><b>${pct(p)}%</b> ${won(p.sale)}원 <s>${won(p.price)}</s></span>
        <span class="deal__bar"><i style="width:${Math.min(96, 40 + (p.sold % 55))}%"></i></span><span class="deal__left">${Math.min(96, 40 + (p.sold % 55))}% 판매</span></span></a>`).join('')}</div>
    </section>

    <section class="sec">
      <div class="sec__head"><h2><span class="sec__en">Best Sellers</span><span class="sec__ko">실시간 베스트</span></h2><a class="sec__more" href="#/best">VIEW ALL ${ICON.chev}</a></div>
      <div class="tabs" role="tablist" id="bestTabs"><button class="is-on" data-bc="">전체</button>${Object.entries(state.cats).map(([k, v]) => `<button data-bc="${k}">${esc(v)}</button>`).join('')}</div>
      <div id="bestGrid">${grid(best.slice(0, 8), { rank: true })}</div>
    </section>

    <section class="sec look">
      <div class="sec__head"><h2><span class="sec__en">Lookbook</span><span class="sec__ko">이번 주 스타일링 — 사진을 누르면 비슷한 상품을 모아 보여 드려요</span></h2></div>
      <div class="look__grid">${LOOKS.map((l) => `<a class="look__item" href="#/search?tag=${encodeURIComponent(l.tag)}"><img src="/assets/img/look/${l.img}.webp" alt="${esc(l.ko)}" loading="lazy"><span class="look__cap"><em>${l.no}</em><b>${l.en}</b><span>${esc(l.ko)}</span><i>#${esc(l.tag)} 상품 보기 →</i></span></a>`).join('')}</div>
    </section>

    <section class="sec trend" id="trend"></section>

    <a class="band" href="#/signup"><span class="band__en">Join the Club</span><span class="band__ko">지금 가입하면 <b>3,000원 쿠폰 + 첫 구매 10% + 1,000P</b></span><em>JOIN NOW ${ICON.chev}</em></a>

    <section class="sec">
      <div class="sec__head"><h2><span class="sec__en">New Arrivals</span><span class="sec__ko">이번 주 신상품</span></h2><a class="sec__more" href="#/new">VIEW ALL ${ICON.chev}</a></div>
      ${grid(news)}
    </section>
  </div>`;

  bindHero(view, gone);
  const timer = setInterval(() => { const t = $('#dealTimer'); if (!t || gone()) return clearInterval(timer); t.textContent = untilMidnight(); }, 1000);
  $('#bestTabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-bc]');
    if (!b) return;
    $$('#bestTabs button').forEach((x) => x.classList.toggle('is-on', x === b));
    $('#bestGrid').innerHTML = grid(best.filter((p) => !b.dataset.bc || p.cat === b.dataset.bc).slice(0, 8), { rank: true });
  });

  // 맞춤 추천 · 인기 검색어
  const r = await api('/reco').catch(() => null);
  if (gone() || !r) return;
  const me = state.me;
  const recoItems = r.products.map((x) => ({ p: product(x.id), reason: x.reason })).filter((x) => x.p);
  $('#forYou').innerHTML = r.personalized
    ? `<div class="sec__head"><h2><span class="sec__en">Picked for You</span><span class="sec__ko">${esc(me.name)}님의 검색 · 관심 상품을 분석한 추천</span></h2><a class="sec__more" href="#/foryou">MORE ${ICON.chev}</a></div>
       <div class="interest"><span class="interest__lbl">최근 검색 · 관심 상품 분석</span><div class="chips">${r.tags.slice(0, 8).map((t, i) => `<a class="chip chip--tag${i < 3 ? ' chip--hot' : ''}" href="#/search?tag=${encodeURIComponent(t.tag)}">#${esc(t.tag)}</a>`).join('')}</div>
       ${r.related.length ? `<span class="interest__lbl">이런 태그는 어때요?</span><div class="chips">${r.related.slice(0, 6).map((t) => `<a class="chip" href="#/search?tag=${encodeURIComponent(t)}">#${esc(t)}</a>`).join('')}</div>` : ''}</div>
       ${rail(recoItems)}`
    : `<div class="reco-cta">
        <div><span class="reco-cta__ico">${ICON.spark}</span><h2>${me ? `${esc(me.name)}님, 검색을 시작해 보세요` : '나만의 추천 태그 받기'}</h2>
        <p>${me ? '검색하고 상품을 둘러볼수록 관심 태그를 분석해서 맞춤 상품을 추천해 드려요.' : '로그인하면 검색어 · 본 상품 · 장바구니를 분석해서 <b>추천 태그</b>와 <b>맞춤 상품</b>을 보여 드려요.'}</p>
        ${me ? `<div class="chips">${r.trendTags.slice(0, 8).map((t) => `<a class="chip chip--tag" href="#/search?tag=${encodeURIComponent(t)}">#${esc(t)}</a>`).join('')}</div>` : '<div class="btn-row"><a class="btn btn--dark" href="#/login?next=/foryou">로그인</a><button class="btn btn--accent" data-demo>체험 계정으로 바로 보기</button></div>'}</div>
      </div>
      <div class="sec__head"><h2><span class="sec__en">Most Loved</span><span class="sec__ko">지금 가장 많이 사는 상품</span></h2></div>${rail(recoItems)}`;
  $('[data-demo]', view)?.addEventListener('click', async () => { const { demoLogin } = await import('./auth.js'); demoLogin('/'); });

  $('#trend').innerHTML = `<div class="trend__col"><div class="sec__head"><h2><span class="sec__en">Trending</span><span class="sec__ko">인기 검색어 · 최근 7일</span></h2></div>
      <ol class="rank rank--big">${r.popular.map((x, i) => `<li><a href="#/search?q=${encodeURIComponent(x.q)}"><em>${i + 1}</em><span>${esc(x.q)}</span>${x.change == null ? '<i class="rk rk--new">NEW</i>' : x.change > 0 ? `<i class="rk rk--up">${ICON.up}${x.change}</i>` : x.change < 0 ? `<i class="rk rk--down">${ICON.down}${-x.change}</i>` : '<i class="rk">-</i>'}</a></li>`).join('')}</ol></div>
    <div class="trend__col"><div class="sec__head"><h2><span class="sec__en">Style Index</span><span class="sec__ko">지금 뜨는 태그</span></h2></div>
      <div class="tagcloud">${r.trendTags.map((t, i) => `<a href="#/search?tag=${encodeURIComponent(t)}" style="--w:${Math.max(0.85, 1.35 - i * 0.07)}">#${esc(t)}</a>`).join('')}</div>
      <p class="trend__note">${ICON.tag} 태그를 누르면 같은 태그의 상품을 모아 보여 드려요.</p></div>`;
}
