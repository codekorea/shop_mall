import { api, state, product, loadMe, errMsg, go } from '../store.js';
import { $, $$, esc, won, ICON, productImage, artBg, toast, empty, rail } from '../ui.js';
import config from '../config.js';

const k = (x) => `${x.product_id}|${x.color}|${x.size}`;

export async function render(view, parts, query, gone) {
  const d = await api('/cart');
  if (gone()) return;
  const items = d.items.filter((x) => product(x.product_id));
  const sel = new Set(items.filter((x) => x.stock >= x.qty).map(k));

  const draw = () => {
    if (!items.length) {
      view.innerHTML = `<div class="wrap page">${empty('장바구니가 비어 있어요', '마음에 드는 상품을 담아 보세요.', '<a class="btn btn--dark" href="#/best">BEST 상품 보기</a>')}</div>`;
      return;
    }
    const chosen = items.filter((x) => sel.has(k(x)));
    const sub = chosen.reduce((a, x) => a + product(x.product_id).sale * x.qty, 0);
    const list = chosen.reduce((a, x) => a + product(x.product_id).price * x.qty, 0);
    const ship = !chosen.length || sub >= config.freeShip ? 0 : config.shipFee;
    const need = config.freeShip - sub;
    // 무료배송까지 모자란 금액에 맞는 상품
    const fill = need > 0 && chosen.length ? state.catalog.filter((p) => p.sale >= need && p.sale <= need + 15000 && p.stock > 0 && !items.some((x) => x.product_id === p.id)).sort((a, b) => b.sold - a.sold).slice(0, 8) : [];
    view.innerHTML = `<div class="wrap page cart">
      <h1 class="page__title">장바구니 <b>${items.length}</b></h1>
      <div class="cart__layout">
        <div>
          <div class="ship-bar">${need > 0 ? `${ICON.truck}<span><b>${won(need)}원</b> 더 담으면 <b>무료배송</b></span>` : `${ICON.truck}<span><b>무료배송</b> 조건을 채웠어요!</span>`}<i><em style="width:${Math.min(100, (sub / config.freeShip) * 100)}%"></em></i></div>
          <div class="cart__tools"><label class="check"><input type="checkbox" id="selAll" ${sel.size === items.length ? 'checked' : ''}><span>전체 선택 (${sel.size}/${items.length})</span></label><button class="link" data-delsel>선택 삭제</button></div>
          <ul class="cart__list">${items.map((x) => {
            const p = product(x.product_id);
            const out = x.stock < x.qty;
            return `<li class="citem${out ? ' is-out' : ''}">
              <label class="check"><input type="checkbox" data-sel="${esc(k(x))}" ${sel.has(k(x)) ? 'checked' : ''} ${out ? 'disabled' : ''}><span class="sr">선택</span></label>
              <a href="#/p/${p.id}" class="citem__img" style="--bg:${artBg(p, x.color)}">${productImage(p, x.color)}</a>
              <div class="citem__info"><a href="#/p/${p.id}" class="citem__name">${esc(p.name)}</a><span class="citem__opt">${esc(x.color)} / ${esc(x.size)}</span>
                ${out ? `<span class="warn">${x.stock ? `재고가 ${x.stock}개뿐이에요` : '품절된 옵션이에요'}</span>` : x.stock <= 3 ? `<span class="warn">${x.stock}개 남음</span>` : ''}
                <div class="citem__row"><div class="qty"><button data-q="${esc(k(x))}" data-d="-1" aria-label="빼기">−</button><input value="${x.qty}" readonly aria-label="수량"><button data-q="${esc(k(x))}" data-d="1" aria-label="더하기">+</button></div>
                <span class="citem__price"><s>${won(p.price * x.qty)}</s><b>${won(p.sale * x.qty)}원</b></span></div></div>
              <button class="icon-btn icon-btn--sm citem__del" data-del="${esc(k(x))}" aria-label="삭제">${ICON.close}</button></li>`;
          }).join('')}</ul>
        </div>
        <aside class="summary">
          <h2>결제 예정 금액</h2>
          <dl><div><dt>상품 금액</dt><dd>${won(list)}원</dd></div><div><dt>상품 할인</dt><dd class="minus">-${won(list - sub)}원</dd></div><div><dt>배송비</dt><dd>${ship ? `+${won(ship)}원` : '무료'}</dd></div>
          <div class="summary__total"><dt>합계</dt><dd><b>${won(sub + ship)}</b>원</dd></div></dl>
          <p class="summary__hint">쿠폰 · 적립금은 주문서에서 쓸 수 있어요. (보유 쿠폰 ${state.coupons}장 · ${won(state.me.points)}P)</p>
          <button class="btn btn--dark btn--block" data-order ${chosen.length ? '' : 'disabled'}>${chosen.length ? `${chosen.length}개 상품 주문하기` : '상품을 선택해 주세요'}</button>
        </aside>
      </div>
      ${fill.length ? `<section class="sec"><div class="sec__head"><h2>이 상품을 더하면 무료배송!</h2><span class="sec__sub">${won(need)}원 이상 상품</span></div>${rail(fill)}</section>` : ''}
    </div>
    <div class="buybar buybar--cart"><span>합계 <b>${won(sub + ship)}원</b></span><button class="btn btn--dark" data-order ${chosen.length ? '' : 'disabled'}>주문하기 (${chosen.length})</button></div>`;
  };
  draw();

  const find = (key) => items.find((x) => k(x) === key);
  view.addEventListener('change', (e) => {
    if (e.target.id === 'selAll') { items.forEach((x) => (e.target.checked && x.stock >= x.qty ? sel.add(k(x)) : sel.delete(k(x)))); draw(); }
    const s = e.target.dataset.sel;
    if (s) { e.target.checked ? sel.add(s) : sel.delete(s); draw(); }
  });
  view.addEventListener('click', async (e) => {
    const t = e.target;
    const q = t.closest('[data-q]');
    if (q) {
      const x = find(q.dataset.q);
      const n = x.qty + Number(q.dataset.d);
      if (n < 1) return;
      if (n > Math.min(20, x.stock)) return toast(`최대 ${Math.min(20, x.stock)}개까지 살 수 있어요.`);
      try { await api('/cart', { method: 'PATCH', body: { ...x, qty: n } }); x.qty = n; draw(); loadMe(); } catch (err) { toast(errMsg(err)); }
      return;
    }
    const del = t.closest('[data-del]'), delSel = t.closest('[data-delsel]');
    if (del || delSel) {
      const rm = del ? [find(del.dataset.del)] : items.filter((x) => sel.has(k(x)));
      if (!rm.length) return toast('삭제할 상품을 선택해 주세요.');
      await api('/cart', { method: 'DELETE', body: { items: rm } }).catch((err) => toast(errMsg(err)));
      for (const x of rm) { items.splice(items.indexOf(x), 1); sel.delete(k(x)); }
      draw(); loadMe();
      return;
    }
    if (t.closest('[data-order]')) {
      const chosen = items.filter((x) => sel.has(k(x))).map(({ product_id, color, size, qty }) => ({ product_id, color, size, qty }));
      try { sessionStorage.setItem('shop_cart_sel', JSON.stringify(chosen)); } catch { /* 저장 불가 */ }
      go('#/checkout');
    }
  });
}
