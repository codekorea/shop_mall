import { api, state, product, loadMe, errMsg, go } from '../store.js';
import { $, $$, esc, won, ICON, pct, productImage, artBg, stars, toast, rail, kstDate } from '../ui.js';
import config from '../config.js';

// 카테고리별 실측 (cm) — 실제 쇼핑몰에서는 상품마다 관리자에서 입력
const SIZE_TABLE = {
  top: [['', '어깨', '가슴', '총장', '소매'], ['S', 48, 56, 68, 58], ['M', 50, 59, 70, 59], ['L', 52, 62, 72, 60], ['XL', 54, 65, 74, 61], ['FREE', 56, 64, 72, 60]],
  bottom: [['', '허리', '엉덩이', '허벅지', '총장'], ['S', 34, 50, 32, 100], ['M', 36, 52, 33, 101], ['L', 38, 54, 34, 102], ['XL', 40, 56, 35, 103], ['FREE', 34, 54, 34, 50]],
  skirt: [['', '허리', '엉덩이', '총장'], ['S', 33, 46, 45], ['M', 35, 48, 46], ['L', 37, 50, 47], ['FREE', 35, 50, 110]],
};
const tableFor = (cat) => SIZE_TABLE[{ outer: 'top', knit: 'top', training: 'top', top: 'top', bottom: 'bottom', skirt: 'skirt' }[cat]];

/** 한국 시간 평일 14시 전이면 오늘 출발 */
function shipEta() {
  const d = new Date(Date.now() + 9 * 3600e3);
  const day = d.getUTCDay(), h = d.getUTCHours();
  if (day >= 1 && day <= 5 && h < 14) return '<b>오늘 출발</b> · 14시 전 결제 시';
  const add = day === 5 ? 3 : day === 6 ? 2 : 1;
  const n = new Date(d.getTime() + add * 864e5);
  return `<b>${n.getUTCMonth() + 1}/${n.getUTCDate()}(${'일월화수목금토'[n.getUTCDay()]}) 출발</b> 예정`;
}

export async function render(view, parts, query, gone) {
  const id = Number(parts[1]);
  const d = await api(`/products/${id}`);
  if (gone()) return;
  const p = d.product;
  const stock = new Map(d.stock.map((s) => [`${s.color}|${s.size}`, s.qty]));
  let color = p.colors[0].n;
  const picked = []; // {color,size,qty}
  const total = d.reviews.length;
  const avg = p.rating;
  const fitTotal = Object.values(d.fits).reduce((a, b) => a + b, 0) || 1;
  const table = tableFor(p.cat).filter((r, i) => !i || p.sizes.includes(r[0]));

  view.innerHTML = `<div class="wrap page pd">
    <nav class="crumb"><a href="#/">홈</a>${ICON.chev}<a href="#/c/${p.cat}">${esc(state.cats[p.cat])}</a></nav>
    <div class="pd__top">
      <div class="pd__gallery">
        <div class="pd__main" id="pdMain" style="--bg:${artBg(p, color)}">${productImage(p, color, { eager: true })}${p.isNew ? '<span class="badge badge--new pd__new">NEW</span>' : ''}</div>
        <div class="pd__thumbs" id="pdThumbs">${p.images?.length > 1 ? p.images.map((_, i) => `<button type="button" data-img="${i}" class="${i ? '' : 'is-on'}" style="--bg:${artBg(p)}">${productImage(p, null, { idx: i })}</button>`).join('')
          : p.images?.length ? '' : p.colors.map((c) => `<button type="button" data-thumb="${esc(c.n)}" class="${c.n === color ? 'is-on' : ''}" style="--bg:${artBg(p, c.n)}" aria-label="${esc(c.n)}">${productImage(p, c.n)}</button>`).join('')}</div>
      </div>
      <div class="pd__info">
        <div class="pd__tags">${p.tags.map((t) => `<a href="#/search?tag=${encodeURIComponent(t)}">#${esc(t)}</a>`).join('')}</div>
        <h1 class="pd__name">${esc(p.name)}</h1>
        ${total ? `<a class="pd__rate" href="#reviews">${stars(avg, 14)} <b>${avg.toFixed(1)}</b> <span>후기 ${total}개</span></a>` : ''}
        <div class="pd__price"><s>${won(p.price)}원</s><div><b class="pd__pct">${pct(p)}%</b><b class="pd__sale">${won(p.sale)}</b>원</div></div>
        <dl class="pd__meta">
          <div><dt>적립금</dt><dd>${won(Math.floor(p.sale * config.pointRate))}P (1%) · 후기 작성 시 500P</dd></div>
          <div><dt>배송</dt><dd>${shipEta()}<br><span class="muted">${won(config.shipFee)}원 · ${won(config.freeShip)}원 이상 무료배송</span></dd></div>
          <div><dt>혜택</dt><dd>신규가입 3,000원 쿠폰 · 첫 구매 10%</dd></div>
        </dl>
        <div class="opt">
          <div class="opt__label">색상 <b id="colorName">${esc(color)}</b></div>
          <div class="opt__colors">${p.colors.map((c) => `<button type="button" class="cswatch${c.n === color ? ' is-on' : ''}" data-color="${esc(c.n)}" title="${esc(c.n)}" style="--c:${c.h}"><span>${esc(c.n)}</span></button>`).join('')}</div>
          <div class="opt__label">사이즈 <button type="button" class="link" data-sizeguide>사이즈표 보기</button></div>
          <div class="opt__sizes" id="sizes"></div>
        </div>
        <div class="picked" id="picked"></div>
        <div class="pd__total" id="pdTotal" hidden><span>총 상품금액</span><b id="totalVal">0</b>원</div>
        <div class="pd__btns">
          <button class="btn btn--line btn--icon pd__wish${state.wish.has(p.id) ? ' is-on' : ''}" data-wish="${p.id}" data-label aria-label="찜하기">${state.wish.has(p.id) ? ICON.heartFill : ICON.heart}<span>${state.wish.has(p.id) ? '찜 완료' : '찜'}</span></button>
          <button class="btn btn--line" data-add>장바구니</button>
          <button class="btn btn--dark" data-buy>바로구매</button>
        </div>
      </div>
    </div>

    <nav class="pd__tabs" id="pdTabs"><a href="#detail" class="is-on">상세정보</a><a href="#reviews">후기 <b>${total}</b></a><a href="#ship">배송 · 교환</a></nav>

    <section class="pd__sec" id="detail">
      <h2>상품 정보</h2>
      <p class="pd__desc">${esc(p.description)}</p>
      <div class="pd__detailimg" style="--bg:${artBg(p, color)}">${productImage(p, color, { idx: 1 })}</div>
      <table class="spec"><tr><th>소재</th><td>${esc(p.material)}</td></tr><tr><th>색상</th><td>${p.colors.map((c) => esc(c.n)).join(', ')}</td></tr><tr><th>사이즈</th><td>${p.sizes.join(', ')}</td></tr>
        <tr><th>세탁</th><td>찬물 단독 손세탁 · 건조기 사용 금지 · 뒤집어서 세탁망 사용</td></tr><tr><th>제조국</th><td>대한민국 / 중국 (상품별 상이)</td></tr></table>
      <h3>실측 사이즈 (cm)</h3>
      <div class="table-scroll"><table class="sizetable"><tr>${table[0].map((h) => `<th>${h}</th>`).join('')}</tr>${table.slice(1).map((r) => `<tr>${r.map((v, i) => (i ? `<td>${v}</td>` : `<th>${v}</th>`)).join('')}</tr>`).join('')}</table></div>
      <p class="hint">측정 방법에 따라 1~3cm 차이가 날 수 있어요.</p>
    </section>

    <section class="pd__sec" id="reviews">
      <h2>후기 <b>${total}</b></h2>
      ${total ? `<div class="rv-sum">
        <div class="rv-sum__avg"><b>${avg.toFixed(1)}</b>${stars(avg, 18)}<span>${total}명 평가</span></div>
        <div class="rv-sum__dist">${d.dist.map((n, i) => `<div><span>${5 - i}점</span><i><em style="width:${(n / total) * 100}%"></em></i><span>${n}</span></div>`).join('')}</div>
        <div class="rv-sum__fit"><b>사이즈</b>${['작아요', '정사이즈', '커요'].map((f) => `<div><span>${f}</span><i><em style="width:${((d.fits[f] || 0) / fitTotal) * 100}%"></em></i><span>${Math.round(((d.fits[f] || 0) / fitTotal) * 100)}%</span></div>`).join('')}</div>
      </div>
      <ul class="rv-list">${d.reviews.slice(0, 10).map((r) => `<li><div class="rv__head">${stars(r.rating, 12)}<b>${esc(r.author)}</b><time>${kstDate(r.created_at)}</time></div>
        <div class="rv__opt">${esc(r.option_text)}${r.fit ? ` · 사이즈 <b>${esc(r.fit)}</b>` : ''}</div><p>${esc(r.body)}</p></li>`).join('')}</ul>
      ${total > 10 ? `<button class="btn btn--line more" data-morerv>후기 더보기 (${total - 10})</button>` : ''}` : '<p class="muted">아직 후기가 없어요. 구매 후 첫 후기를 남겨 주세요! (500P 적립)</p>'}
      <p class="hint">후기는 구매하신 분만 마이페이지 › 주문내역에서 쓸 수 있어요.</p>
    </section>

    <section class="pd__sec" id="ship">
      <h2>배송 · 교환 · 반품</h2>
      <ul class="bullets"><li>배송비 ${won(config.shipFee)}원 · ${won(config.freeShip)}원 이상 구매 시 무료 (제주 · 도서산간 3,000원 추가)</li><li>평일 14시 전 결제 시 당일 출고, 보통 1~2일 안에 받아요. (CJ대한통운)</li>
        <li>상품을 받은 날부터 7일 안에 마이페이지에서 교환 · 반품을 신청할 수 있어요.</li><li>단순 변심 반품은 왕복 배송비 6,000원이 들어요. 상품 불량 · 오배송은 무료예요.</li><li>착용 · 세탁했거나 택을 뗀 상품은 교환 · 반품이 어려워요.</li></ul>
    </section>

    <section class="sec"><div class="sec__head"><h2>비슷한 상품</h2><span class="sec__sub">태그가 많이 겹치는 순</span></div>${rail(d.similar.map(product).filter(Boolean))}</section>
    ${d.also.length ? `<section class="sec"><div class="sec__head"><h2>이 상품을 본 회원들이 함께 본 상품</h2></div>${rail(d.also.map(product).filter(Boolean))}</section>` : ''}
  </div>
  <div class="buybar"><button class="btn btn--line btn--icon" data-wish="${p.id}" aria-label="찜하기">${state.wish.has(p.id) ? ICON.heartFill : ICON.heart}</button><button class="btn btn--dark" data-openbuy>구매하기</button></div>`;

  const sizesEl = $('#sizes', view), pickedEl = $('#picked', view);
  const drawSizes = () => {
    sizesEl.innerHTML = p.sizes.map((z) => {
      const q = stock.get(`${color}|${z}`) ?? 0;
      return `<button type="button" class="size${q ? '' : ' is-out'}" data-size="${z}" ${q ? '' : 'disabled'}>${z}${q === 0 ? '<small>품절</small>' : q <= 3 ? `<small class="warn">${q}개 남음</small>` : ''}</button>`;
    }).join('');
  };
  const drawPicked = () => {
    pickedEl.innerHTML = picked.map((x, i) => `<div class="picked__row"><span>${esc(x.color)} / ${x.size}</span>
      <div class="qty"><button type="button" data-q="${i}" data-d="-1" aria-label="빼기">−</button><input value="${x.qty}" readonly aria-label="수량"><button type="button" data-q="${i}" data-d="1" aria-label="더하기">+</button></div>
      <b>${won(p.sale * x.qty)}원</b><button type="button" class="icon-btn icon-btn--sm" data-rm="${i}" aria-label="삭제">${ICON.close}</button></div>`).join('');
    const sum = picked.reduce((a, x) => a + x.qty * p.sale, 0);
    $('#pdTotal', view).hidden = !picked.length;
    $('#totalVal', view).textContent = won(sum);
  };
  const setColor = (c) => {
    color = c;
    $('#colorName', view).textContent = c;
    $$('[data-color]', view).forEach((b) => b.classList.toggle('is-on', b.dataset.color === c));
    $$('[data-thumb]', view).forEach((b) => b.classList.toggle('is-on', b.dataset.thumb === c));
    if (!p.images?.length) {
      const m = $('#pdMain', view);
      m.style.setProperty('--bg', artBg(p, c));
      m.firstElementChild.outerHTML = productImage(p, c, { eager: true });
      const di = $('.pd__detailimg', view);
      di.style.setProperty('--bg', artBg(p, c));
      di.innerHTML = productImage(p, c);
    }
    drawSizes();
  };
  drawSizes();

  view.addEventListener('click', (e) => {
    const t = e.target;
    const c = t.closest('[data-color]') || t.closest('[data-thumb]');
    if (c) return setColor(c.dataset.color || c.dataset.thumb);
    const im = t.closest('[data-img]');
    if (im) {
      $$('[data-img]', view).forEach((b) => b.classList.toggle('is-on', b === im));
      $('#pdMain', view).firstElementChild.outerHTML = productImage(p, null, { idx: +im.dataset.img, eager: true });
      return;
    }
    const s = t.closest('[data-size]');
    if (s) {
      const z = s.dataset.size;
      const ex = picked.find((x) => x.color === color && x.size === z);
      if (ex) toast('이미 선택한 옵션이에요. 수량을 바꿔 주세요.');
      else picked.push({ color, size: z, qty: 1 });
      return drawPicked();
    }
    const q = t.closest('[data-q]');
    if (q) {
      const x = picked[+q.dataset.q];
      const max = Math.min(20, stock.get(`${x.color}|${x.size}`) || 0);
      const n = x.qty + Number(q.dataset.d);
      if (n > max) toast(`최대 ${max}개까지 살 수 있어요.`);
      x.qty = Math.max(1, Math.min(max, n));
      return drawPicked();
    }
    const rm = t.closest('[data-rm]');
    if (rm) { picked.splice(+rm.dataset.rm, 1); return drawPicked(); }
    if (t.closest('[data-sizeguide]')) return $('#detail .sizetable', view).scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (t.closest('[data-openbuy]')) return $('.pd__info', view).scrollIntoView({ behavior: 'smooth' });
    if (t.closest('[data-add]')) return addToCart(false);
    if (t.closest('[data-buy]')) return addToCart(true);
    const tab = t.closest('#pdTabs a');
    if (tab) { e.preventDefault(); $(tab.getAttribute('href'), view).scrollIntoView({ behavior: 'smooth' }); $$('#pdTabs a', view).forEach((a) => a.classList.toggle('is-on', a === tab)); }
    if (t.closest('[data-morerv]')) {
      $('.rv-list', view).insertAdjacentHTML('beforeend', d.reviews.slice(10).map((r) => `<li><div class="rv__head">${stars(r.rating, 12)}<b>${esc(r.author)}</b><time>${kstDate(r.created_at)}</time></div><div class="rv__opt">${esc(r.option_text)}${r.fit ? ` · 사이즈 <b>${esc(r.fit)}</b>` : ''}</div><p>${esc(r.body)}</p></li>`).join(''));
      t.closest('[data-morerv]').remove();
    }
  });

  async function addToCart(buyNow) {
    if (!picked.length) {
      toast('사이즈를 선택해 주세요.');
      $('.opt', view).scrollIntoView({ behavior: 'smooth', block: 'center' });
      sizesEl.classList.add('shake');
      setTimeout(() => sizesEl.classList.remove('shake'), 500);
      return;
    }
    if (!state.me) { go(`#/login?next=${encodeURIComponent(`/p/${p.id}`)}`); return; }
    const items = picked.map((x) => ({ product_id: p.id, ...x }));
    if (buyNow) {
      try { sessionStorage.setItem('shop_direct', JSON.stringify(items)); } catch { /* 저장 불가 */ }
      go('#/checkout?direct=1');
      return;
    }
    try {
      for (const it of items) await api('/cart', { method: 'POST', body: it });
      await loadMe();
      picked.length = 0;
      drawPicked();
      toast('장바구니에 담았어요.', { action: '장바구니 보기', href: '#/cart' });
    } catch (err) { toast(errMsg(err)); }
  }
}
