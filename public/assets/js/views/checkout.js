import { api, state, product, loadMe, errMsg, go } from '../store.js';
import { $, $$, esc, won, ICON, productImage, artBg, toast, empty } from '../ui.js';
import config from '../config.js';

const MEMOS = ['', '문 앞에 놓아 주세요', '경비실에 맡겨 주세요', '배송 전에 연락 주세요', '택배함에 넣어 주세요'];

/** 다음(카카오) 우편번호 서비스 — 무료, 키 필요 없음 */
function loadPostcode() {
  if (window.daum?.Postcode) return Promise.resolve();
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';
    s.onload = res; s.onerror = rej;
    document.head.append(s);
  });
}
function loadToss() {
  if (window.TossPayments) return Promise.resolve();
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://js.tosspayments.com/v2/standard';
    s.onload = res; s.onerror = rej;
    document.head.append(s);
  });
}

export async function render(view, parts, query, gone) {
  const direct = query.get('direct') === '1';
  let items = [];
  try { items = JSON.parse(sessionStorage.getItem(direct ? 'shop_direct' : 'shop_cart_sel') || '[]'); } catch { /* 없음 */ }
  items = items.filter((x) => product(x.product_id));
  if (!items.length) { view.innerHTML = `<div class="wrap page">${empty('주문할 상품이 없어요', '', '<a class="btn btn--dark" href="#/cart">장바구니로</a>')}</div>`; return; }
  const [{ items: coupons }] = await Promise.all([api('/coupons'), loadMe()]);
  if (gone()) return;
  const me = state.me;
  const usable = coupons.filter((c) => !c.used_order && Date.parse(c.expires_at.replace(' ', 'T') + 'Z') > Date.now());
  const f = { coupon_id: '', points: 0, method: config.demo ? 'toss' : 'toss' };

  view.innerHTML = `<div class="wrap page checkout">
    <h1 class="page__title">주문 · 결제</h1>
    <div class="cart__layout">
      <form id="coForm" novalidate>
        <section class="box">
          <h2>배송지</h2>
          <div class="field2"><label>받는 분<input name="name" required maxlength="30" value="${esc(me.name)}" autocomplete="name"></label>
          <label>휴대폰<input name="phone" required inputmode="tel" maxlength="13" placeholder="010-0000-0000" value="${esc(me.phone)}" autocomplete="tel"></label></div>
          <label>주소</label>
          <div class="addr"><input name="zip" required readonly placeholder="우편번호" value="${esc(me.zip)}"><button type="button" class="btn btn--line btn--sm" data-post>주소 찾기</button></div>
          <input name="addr1" required readonly placeholder="기본 주소" value="${esc(me.addr1)}">
          <div id="postWrap" class="post-wrap" hidden></div>
          <input name="addr2" maxlength="120" placeholder="상세 주소 (동 · 호수)" value="${esc(me.addr2)}" autocomplete="address-line2">
          <select name="memo">${MEMOS.map((m) => `<option value="${esc(m)}">${m || '배송 요청사항 (선택)'}</option>`).join('')}</select>
          <label class="check"><input type="checkbox" name="save_address" ${me.addr1 ? '' : 'checked'}><span>기본 배송지로 저장</span></label>
        </section>

        <section class="box">
          <h2>주문 상품 <b>${items.length}</b></h2>
          <ul class="olist">${items.map((x) => { const p = product(x.product_id); return `<li><span class="olist__img" style="--bg:${artBg(p, x.color)}">${productImage(p, x.color)}</span><div><b>${esc(p.name)}</b><span>${esc(x.color)} / ${esc(x.size)} · ${x.qty}개</span></div><em>${won(p.sale * x.qty)}원</em></li>`; }).join('')}</ul>
        </section>

        <section class="box">
          <h2>할인 · 적립금</h2>
          <label>쿠폰 <span class="muted">(보유 ${usable.length}장)</span></label>
          <select name="coupon"><option value="">쿠폰 선택 안 함</option>${usable.map((c) => `<option value="${c.id}" data-min="${c.min_total}">${esc(c.name)}${c.min_total ? ` · ${won(c.min_total)}원 이상` : ''}</option>`).join('')}</select>
          <label>적립금 <span class="muted">(보유 ${won(me.points)}P)</span></label>
          <div class="addr"><input name="points" type="number" min="0" max="${me.points}" step="100" value="0" inputmode="numeric"><button type="button" class="btn btn--line btn--sm" data-allpoints>전액 사용</button></div>
          <p class="hint">쿠폰 코드가 있으면 마이페이지 › 쿠폰에서 등록하세요. (샘플 코드: HERKS2026)</p>
        </section>

        <section class="box">
          <h2>결제 수단</h2>
          ${config.demo ? `<div class="paytabs"><label class="paytab"><input type="radio" name="method" value="toss" checked><span><b>토스페이먼츠</b><small>테스트 결제창 · 카드 · 간편결제</small></span></label>
            <label class="paytab"><input type="radio" name="method" value="demo"><span><b>데모 결제</b><small>결제창 없이 바로 완료</small></span></label></div>` : ''}
          <div id="tossBox"><div id="payMethods"></div><div id="payAgree"></div><p class="hint" id="tossMsg">토스페이먼츠 <b>테스트 환경</b>이에요. 실제로 돈이 나가지 않아요.</p></div>
        </section>
        <label class="check check--agree"><input type="checkbox" name="agree" required><span>주문 내용을 확인했고, 결제에 동의합니다. <a href="/terms" target="_blank">이용약관</a> · <a href="/privacy" target="_blank">개인정보 수집 · 이용</a> (필수)</span></label>
      </form>
      <aside class="summary" id="summary"></aside>
    </div>
  </div>
  <div class="buybar buybar--cart"><span>결제 <b id="barTotal">-</b></span><button class="btn btn--dark" data-pay>결제하기</button></div>`;

  const form = $('#coForm', view);
  let totals = null, widgets = null, tossReady = false;

  const body = () => {
    const fd = new FormData(form);
    return {
      items, from_cart: !direct, coupon_id: fd.get('coupon') || null, points: Number(fd.get('points') || 0),
      ship: { name: fd.get('name'), phone: fd.get('phone'), zip: fd.get('zip'), addr1: fd.get('addr1'), addr2: fd.get('addr2'), memo: fd.get('memo') },
      save_address: fd.get('save_address') === 'on', agree: fd.get('agree') === 'on',
    };
  };

  async function recalc() {
    try {
      totals = await api('/orders', { method: 'POST', body: { ...body(), preview: true } });
    } catch (e) {
      toast(errMsg(e));
      if (e.message === 'coupon_min' || e.message === 'bad_coupon') { form.coupon.value = ''; return recalc(); }
      if (e.message === 'out_of_stock') { setTimeout(() => go('#/cart'), 1200); }
      return;
    }
    if (gone()) return;
    const t = totals;
    $('#summary', view).innerHTML = `<h2>결제 금액</h2><dl>
      <div><dt>상품 금액</dt><dd>${won(t.subtotal)}원</dd></div>
      <div><dt>쿠폰 할인</dt><dd class="minus">${t.discount ? '-' + won(t.discount) : 0}원</dd></div>
      <div><dt>배송비</dt><dd>${t.shipping ? '+' + won(t.shipping) + '원' : '무료'}</dd></div>
      <div><dt>적립금 사용</dt><dd class="minus">${t.points ? '-' + won(t.points) : 0}원</dd></div>
      <div class="summary__total"><dt>최종 결제</dt><dd><b>${won(t.total)}</b>원</dd></div></dl>
      <p class="summary__earn">구매확정 시 <b>${won(t.earn)}P</b> 적립</p>
      <button class="btn btn--dark btn--block" data-pay>${won(t.total)}원 결제하기</button>`;
    $('#barTotal', view).textContent = won(t.total) + '원';
    if (form.points.value != t.points) form.points.value = t.points;
    if (widgets && tossReady) widgets.setAmount({ currency: 'KRW', value: Math.max(t.total, 0) }).catch(() => {});
  }

  async function mountToss() {
    try {
      await loadToss();
      const tp = window.TossPayments(config.toss.clientKey);
      widgets = tp.widgets({ customerKey: `herksfit_member_${me.id}_cust` });
      await widgets.setAmount({ currency: 'KRW', value: Math.max(totals?.total || 1000, 0) });
      await Promise.all([
        widgets.renderPaymentMethods({ selector: '#payMethods', variantKey: 'DEFAULT' }),
        widgets.renderAgreement({ selector: '#payAgree', variantKey: 'AGREEMENT' }),
      ]);
      tossReady = true;
    } catch (e) {
      console.warn('toss', e);
      $('#tossMsg', view).innerHTML = '토스 결제창을 불러오지 못했어요.' + (config.demo ? ' <b>데모 결제</b>로 진행해 주세요.' : '');
      if (config.demo) form.method.value = 'demo';
      syncMethod();
    }
  }
  const syncMethod = () => { $('#tossBox', view).hidden = form.method?.value === 'demo'; };

  await recalc();
  mountToss();

  form.addEventListener('change', (e) => {
    if (e.target.name === 'method') return syncMethod();
    if (['coupon', 'points'].includes(e.target.name)) recalc();
  });
  form.phone.addEventListener('input', (e) => {
    const v = e.target.value.replace(/\D/g, '').slice(0, 11);
    e.target.value = v.length > 7 ? `${v.slice(0, 3)}-${v.slice(3, v.length - 4)}-${v.slice(-4)}` : v.length > 3 ? `${v.slice(0, 3)}-${v.slice(3)}` : v;
  });

  view.addEventListener('click', async (e) => {
    if (e.target.closest('[data-allpoints]')) { form.points.value = me.points; return recalc(); }
    if (e.target.closest('[data-post]')) {
      try { await loadPostcode(); } catch { return toast('주소 검색을 불러오지 못했어요.'); }
      const wrap = $('#postWrap', view);
      wrap.hidden = false;
      new window.daum.Postcode({
        oncomplete: (d) => {
          form.zip.value = d.zonecode;
          form.addr1.value = d.roadAddress || d.jibunAddress;
          wrap.hidden = true;
          form.addr2.focus();
        },
        width: '100%', height: '100%',
      }).embed(wrap);
      return;
    }
    if (!e.target.closest('[data-pay]')) return;
    const b = body();
    if (!b.ship.name || !/^01\d{8,9}$/.test(String(b.ship.phone).replace(/\D/g, '')) || !b.ship.zip || !b.ship.addr1) {
      toast('배송지(받는 분 · 휴대폰 · 주소)를 확인해 주세요.');
      return form.scrollIntoView({ behavior: 'smooth' });
    }
    if (!b.agree) { toast('결제 동의에 체크해 주세요.'); return $('.check--agree', view).scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    const btns = $$('[data-pay]', view);
    btns.forEach((x) => (x.disabled = true));
    try {
      const o = await api('/orders', { method: 'POST', body: b });
      if (o.paid) return done(o.code);
      if (form.method?.value === 'demo' || !tossReady) {
        await api('/pay/demo', { method: 'POST', body: { code: o.code } });
        return done(o.code);
      }
      await widgets.setAmount({ currency: 'KRW', value: o.total });
      await widgets.requestPayment({
        orderId: o.code, orderName: o.orderName, customerName: o.customerName, customerEmail: o.customerEmail || undefined,
        successUrl: `${location.origin}/pay/success`, failUrl: `${location.origin}/pay/fail`,
      });
    } catch (err) {
      if (err?.code === 'USER_CANCEL') toast('결제를 취소했어요.');
      else toast(err?.message && !err.data ? err.message : errMsg(err));
    } finally { btns.forEach((x) => (x.disabled = false)); }
  });

  async function done(code) {
    try { sessionStorage.removeItem(direct ? 'shop_direct' : 'shop_cart_sel'); } catch { /* 무시 */ }
    await loadMe();
    go(`#/order/${code}?done=1`);
  }
}
