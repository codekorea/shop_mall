import { api, state, product, loadMe, errMsg } from '../store.js';
import { $, esc, won, ICON, productImage, artBg, toast, sheet, confirmBox, kstDateTime } from '../ui.js';
import config from '../config.js';

const STEPS = [['paid', '결제완료'], ['preparing', '상품준비중'], ['shipping', '배송중'], ['delivered', '배송완료'], ['confirmed', '구매확정']];

export async function render(view, parts, query, gone) {
  const code = parts[1];
  const { order: o } = await api(`/orders/${encodeURIComponent(code)}`);
  if (gone()) return;
  const stepIdx = STEPS.findIndex(([s]) => s === o.status);
  const closed = ['canceled', 'returned', 'return_req'].includes(o.status);
  const done = query.get('done') === '1';

  view.innerHTML = `<div class="wrap page order">
    ${done ? `<div class="done"><div class="done__ico">✓</div><h1>${o.status === 'waiting' ? '가상계좌가 발급됐어요' : '주문이 완료됐어요!'}</h1><p>주문번호 <b>${esc(o.code)}</b></p>${o.status === 'waiting' ? `<p class="muted">${esc(o.pay_method)} 으로 입금해 주세요.</p>` : ''}
      <div class="btn-row btn-row--center"><a class="btn btn--line" href="#/">쇼핑 계속하기</a><a class="btn btn--dark" href="#/my/orders">주문내역</a></div></div>`
      : `<nav class="crumb"><a href="#/my">마이페이지</a>${ICON.chev}<a href="#/my/orders">주문내역</a></nav><h1 class="page__title">주문 상세</h1>`}
    <section class="box">
      <div class="order__head"><div><b>${esc(o.code)}</b><span class="muted">${kstDateTime(o.created_at)} 주문</span></div><span class="status status--${o.status}">${esc(o.label)}</span></div>
      ${closed ? `<p class="notice">${o.status === 'return_req' ? '반품 신청을 접수했어요. 상품이 회수되면 환불해 드려요.' : `${esc(o.label)} · ${esc(o.cancel_reason)}`}</p>`
        : `<ol class="steps">${STEPS.map(([s, l], i) => `<li class="${i <= stepIdx ? 'is-done' : ''}${i === stepIdx ? ' is-cur' : ''}"><i></i><span>${l}</span></li>`).join('')}</ol>`}
      ${o.invoice ? `<div class="track">${ICON.truck}<span>${esc(o.courier)} <b>${esc(o.invoice)}</b></span>${o.tracking ? `<a class="btn btn--line btn--sm" href="${esc(o.tracking)}" target="_blank" rel="noopener">배송 조회</a>` : ''}</div>` : ''}
      <div class="btn-row order__actions">
        ${['paid', 'preparing', 'waiting'].includes(o.status) ? '<button class="btn btn--line" data-act="cancel">주문 취소</button>' : ''}
        ${o.status === 'delivered' ? '<button class="btn btn--line" data-act="return">반품 신청</button><button class="btn btn--dark" data-act="confirm">구매확정</button>' : ''}
        ${config.demo && ['paid', 'preparing', 'shipping'].includes(o.status) ? `<button class="btn btn--accent" data-act="simulate">${ICON.spark} 다음 배송 단계로 (샘플)</button>` : ''}
      </div>
    </section>
    <section class="box">
      <h2>주문 상품</h2>
      <ul class="olist">${o.items.map((x) => { const p = product(x.product_id); return `<li>${p ? `<a href="#/p/${p.id}" class="olist__img" style="--bg:${artBg(p, x.color)}">${productImage(p, x.color)}</a>` : '<span class="olist__img"></span>'}<div><b>${esc(x.name)}</b><span>${esc(x.color)} / ${esc(x.size)} · ${x.qty}개</span>
        ${['delivered', 'confirmed'].includes(o.status) ? (x.reviewed ? '<span class="muted">후기 작성 완료</span>' : `<button class="btn btn--line btn--sm" data-review="${x.product_id}" data-name="${esc(x.name)}">후기 쓰기 +500P</button>`) : ''}</div><em>${won(x.price * x.qty)}원</em></li>`; }).join('')}</ul>
    </section>
    <div class="order__cols">
      <section class="box"><h2>배송지</h2><dl class="kv"><div><dt>받는 분</dt><dd>${esc(o.name)}</dd></div><div><dt>연락처</dt><dd>${esc(o.phone.replace(/(\d{3})(\d{3,4})(\d{4})/, '$1-$2-$3'))}</dd></div><div><dt>주소</dt><dd>(${esc(o.zip)}) ${esc(o.addr1)} ${esc(o.addr2)}</dd></div>${o.memo ? `<div><dt>요청사항</dt><dd>${esc(o.memo)}</dd></div>` : ''}</dl></section>
      <section class="box"><h2>결제 정보</h2><dl class="kv"><div><dt>상품 금액</dt><dd>${won(o.subtotal)}원</dd></div><div><dt>쿠폰 할인</dt><dd>-${won(o.discount)}원</dd></div><div><dt>적립금</dt><dd>-${won(o.points_used)}원</dd></div><div><dt>배송비</dt><dd>${won(o.shipping_fee)}원</dd></div>
        <div class="kv__total"><dt>결제 금액</dt><dd><b>${won(o.total)}원</b></dd></div><div><dt>결제 수단</dt><dd>${esc(o.pay_method)}</dd></div><div><dt>적립 예정</dt><dd>${won(o.points_earned)}P (구매확정 시)</dd></div></dl></section>
    </div>
  </div>`;

  view.onclick = async (e) => {
    const a = e.target.closest('[data-act]');
    if (a) {
      const act = a.dataset.act;
      let reason = '';
      if (act === 'cancel' && !(await confirmBox('주문을 취소할까요? 결제한 금액은 바로 환불돼요.', { ok: '주문 취소' }))) return;
      if (act === 'return') {
        reason = await new Promise((res) => {
          const d = sheet(`<div class="opt-list">${['단순 변심', '사이즈가 맞지 않음', '상품 불량', '다른 상품이 옴'].map((r) => `<button type="button" data-r="${r}">${r}</button>`).join('')}</div>`, { title: '반품 사유', cls: 'sheet--sm' });
          let v = '';
          d.addEventListener('click', (ev) => { const b = ev.target.closest('[data-r]'); if (b) { v = b.dataset.r; d.close(); } });
          d.addEventListener('close', () => res(v));
        });
        if (!reason) return;
      }
      if (act === 'confirm' && !(await confirmBox(`구매를 확정할까요? ${won(o.points_earned)}P가 적립되고, 이후에는 반품할 수 없어요.`, { ok: '구매확정' }))) return;
      try {
        const r = await api(`/orders/${encodeURIComponent(code)}/${act}`, { method: 'POST', body: { reason } });
        toast({ cancel: '주문을 취소했어요.', return: '반품을 신청했어요.', confirm: `구매확정! ${won(r.points || 0)}P 적립됐어요.`, simulate: '다음 단계로 진행했어요.' }[act]);
        await loadMe();
        render(view, parts, new URLSearchParams(), gone);
      } catch (err) { toast(errMsg(err)); }
      return;
    }
    const rv = e.target.closest('[data-review]');
    if (rv) {
      const d = sheet(`<form class="rv-form"><p class="rv-form__name">${esc(rv.dataset.name)}</p>
        <div class="rv-stars" role="radiogroup" aria-label="별점">${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="rating" value="${n}" ${n === 5 ? 'checked' : ''}><span>★</span></label>`).join('')}</div>
        <div class="seg">${['작아요', '정사이즈', '커요'].map((f) => `<label><input type="radio" name="fit" value="${f}" ${f === '정사이즈' ? 'checked' : ''}><span>${f}</span></label>`).join('')}</div>
        <textarea name="body" rows="5" maxlength="1000" placeholder="착용감, 색감, 사이즈 등 솔직한 후기를 남겨 주세요. (10자 이상)"></textarea>
        <button class="btn btn--dark btn--block">등록하고 500P 받기</button></form>`, { title: '후기 쓰기' });
      $('form', d).addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.target);
        try {
          await api('/reviews', { method: 'POST', body: { code, product_id: Number(rv.dataset.review), rating: Number(fd.get('rating')), fit: fd.get('fit'), body: fd.get('body') } });
          d.close();
          toast('후기를 등록했어요. 500P 적립!');
          await loadMe();
          render(view, parts, new URLSearchParams(), gone);
        } catch (err) { toast(errMsg(err)); }
      });
    }
  };
}
