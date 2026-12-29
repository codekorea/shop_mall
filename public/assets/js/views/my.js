import { api, state, product, loadMe, errMsg, go } from '../store.js';
import { $, esc, won, ICON, grid, toast, empty, productImage, artBg, confirmBox, kstDate } from '../ui.js';

const MENU = [['orders', '주문내역'], ['coupons', '쿠폰'], ['wish', '찜한 상품'], ['recent', '최근 본 상품'], ['interest', '관심 태그 분석'], ['profile', '회원정보']];
const KIND = { search: '검색', view: '조회', cart: '장바구니', wish: '찜', buy: '구매' };

function shell(sub, inner) {
  const me = state.me;
  const o = state.orders;
  return `<div class="wrap page my">
    <div class="my__head">
      <div class="my__who"><span class="my__avatar">${esc(me.name[0])}</span><div><b>${esc(me.name)}님</b><span class="muted">${me.is_demo ? '체험 계정' : esc(me.email)}</span></div></div>
      <div class="my__stats"><a href="#/my/profile"><b>${won(me.points)}</b><span>적립금</span></a><a href="#/my/coupons"><b>${state.coupons}</b><span>쿠폰</span></a><a href="#/my/wish"><b>${state.wish.size}</b><span>찜</span></a></div>
    </div>
    <div class="my__flow">${[['paid', '결제완료'], ['preparing', '준비중'], ['shipping', '배송중'], ['delivered', '배송완료'], ['confirmed', '구매확정']].map(([s, l]) => `<a href="#/my/orders"><b>${o[s] || 0}</b><span>${l}</span></a>`).join(ICON.chev)}</div>
    <div class="my__layout">
      <nav class="my__menu">${MENU.map(([k, l]) => `<a href="#/my/${k}" class="${sub === k ? 'is-on' : ''}">${l}</a>`).join('')}<button class="link" data-logout>로그아웃</button></nav>
      <div class="my__body">${inner}</div>
    </div>
  </div>`;
}

export async function render(view, parts, query, gone) {
  const sub = parts[1] || 'orders';
  await loadMe();
  if (gone() || !state.me) return;
  let inner = '';

  if (sub === 'orders') {
    const { items } = await api('/orders');
    inner = `<h2 class="my__title">주문내역</h2>${items.length ? `<ul class="olist-card">${items.map((o) => {
      const p = product(o.items[0]?.product_id);
      return `<li><a href="#/order/${o.code}"><div class="olist-card__top"><span>${kstDate(o.created_at)}</span><span class="status status--${o.status}">${esc(o.label)}</span></div>
        <div class="olist-card__main">${p ? `<span class="olist__img" style="--bg:${artBg(p, o.items[0].color)}">${productImage(p, o.items[0].color)}</span>` : ''}<div><b>${esc(o.order_name)}</b><span>${won(o.total)}원 · ${o.items.reduce((a, i) => a + i.qty, 0)}개</span></div>${ICON.chev}</div></a></li>`;
    }).join('')}</ul>` : empty('주문한 상품이 없어요', '', '<a class="btn btn--dark" href="#/best">쇼핑하러 가기</a>')}`;
  }

  if (sub === 'coupons') {
    const { items } = await api('/coupons');
    const now = Date.now();
    inner = `<h2 class="my__title">쿠폰</h2>
      <form class="coupon-reg" id="cpForm"><input name="code" placeholder="쿠폰 코드 입력 (예: HERKS2026)" maxlength="20" autocapitalize="characters"><button class="btn btn--dark btn--sm">등록</button></form>
      ${items.length ? `<ul class="coupons">${items.map((c) => { const off = c.used_order || Date.parse(c.expires_at.replace(' ', 'T') + 'Z') < now; return `<li class="coupon${off ? ' is-off' : ''}">
        <div class="coupon__val">${c.kind === 'amount' ? `${won(c.value)}<small>원</small>` : `${c.value}<small>%</small>`}</div>
        <div class="coupon__info"><b>${esc(c.name)}</b><span>${c.min_total ? `${won(c.min_total)}원 이상 구매 시` : '금액 제한 없음'}${c.max_discount ? ` · 최대 ${won(c.max_discount)}원` : ''}</span><span class="muted">${c.used_order ? '사용 완료' : `${kstDate(c.expires_at)}까지`}</span></div></li>`; }).join('')}</ul>` : empty('쿠폰이 없어요')}`;
  }

  if (sub === 'wish') {
    const items = [...state.wish].map(product).filter(Boolean);
    inner = `<h2 class="my__title">찜한 상품 <b>${items.length}</b></h2>${items.length ? grid(items, { cls: 'grid--3' }) : empty('찜한 상품이 없어요', '하트를 눌러 마음에 드는 상품을 모아 보세요.')}`;
  }

  if (sub === 'recent') {
    const { ids } = await api('/me/recent');
    const items = ids.map(product).filter(Boolean);
    inner = `<h2 class="my__title">최근 본 상품</h2>${items.length ? grid(items, { cls: 'grid--3' }) : empty('최근 본 상품이 없어요')}`;
  }

  if (sub === 'interest') {
    const [{ tags, events }, { items: searches }] = await Promise.all([api('/me/interests'), api('/me/searches')]);
    const max = tags[0]?.score || 1;
    inner = `<h2 class="my__title">관심 태그 분석</h2>
      <p class="muted">최근 60일 동안의 <b>검색어(×3)</b> · 찜(×2.5) · 장바구니(×2) · 구매(×4) · 상품 조회(×1)를 태그별로 더해요. 오래된 기록일수록 점수가 줄어들어요(10일마다 절반).</p>
      ${tags.length ? `<ul class="bars">${tags.map((t, i) => `<li><a href="#/search?tag=${encodeURIComponent(t.tag)}" class="bars__tag${i < 3 ? ' is-hot' : ''}">#${esc(t.tag)}</a>
        <span class="bars__bar"><i style="width:${Math.max(4, (t.score / max) * 100)}%"></i></span><b>${t.score.toFixed(1)}</b>
        <span class="bars__why">${Object.entries(t.why).filter(([, n]) => n).map(([k, n]) => `${KIND[k]} ${n}`).join(' · ')}</span></li>`).join('')}</ul>
        <p class="hint">분석한 기록 ${events}건 · 이 태그들로 홈 · 추천 화면의 상품을 골라요.</p>` : empty('아직 분석할 기록이 없어요', '상품을 검색하고 둘러보면 관심 태그가 생겨요.', '<a class="btn btn--dark" href="#/search?tag=겨울">겨울 상품 보러 가기</a>')}
      <h3 class="my__sub">최근 검색어</h3>
      ${searches.length ? `<div class="chips">${searches.map((s) => `<span class="chip chip--x"><a href="#/search?q=${encodeURIComponent(s.q)}">${esc(s.q)}</a><button type="button" data-delq="${esc(s.q)}" aria-label="삭제">${ICON.close}</button></span>`).join('')}</div>` : '<p class="muted">검색 기록이 없어요.</p>'}
      <div class="btn-row"><button class="btn btn--line btn--sm" data-reset>분석 기록 초기화</button></div>`;
  }

  if (sub === 'profile') {
    const me = state.me;
    inner = `<h2 class="my__title">회원정보</h2>
      <form class="box" id="pfForm">
        <label>이름<input name="name" value="${esc(me.name)}" maxlength="30" required></label>
        <label>휴대폰<input name="phone" value="${esc(me.phone)}" maxlength="13" inputmode="tel"></label>
        <label>기본 배송지</label><input name="zip" value="${esc(me.zip)}" placeholder="우편번호" maxlength="10"><input name="addr1" value="${esc(me.addr1)}" placeholder="기본 주소" maxlength="120"><input name="addr2" value="${esc(me.addr2)}" placeholder="상세 주소" maxlength="120">
        <label class="check"><input type="checkbox" name="marketing" ${me.marketing ? 'checked' : ''}><span>할인 · 이벤트 소식 받기</span></label>
        <button class="btn btn--dark">저장</button>
      </form>
      <p class="muted">가입일 ${kstDate(me.created_at)} · 적립금 ${won(me.points)}P (구매확정 1% · 후기 500P)</p>`;
  }

  if (gone()) return;
  view.innerHTML = shell(sub, inner);

  view.onclick = async (e) => {
    if (e.target.closest('[data-logout]')) {
      await api('/auth/login', { method: 'DELETE' }).catch(() => {});
      await loadMe();
      toast('로그아웃했어요.');
      go('#/');
    }
    const dq = e.target.closest('[data-delq]');
    if (dq) { await api('/me/searches', { method: 'DELETE', body: { q: dq.dataset.delq } }); render(view, parts, query, gone); }
    if (e.target.closest('[data-reset]') && (await confirmBox('검색 · 조회 · 찜 · 장바구니 분석 기록을 모두 지울까요? (주문은 그대로예요)', { ok: '초기화' }))) {
      await api('/me/interests', { method: 'DELETE' });
      toast('분석 기록을 지웠어요.');
      render(view, parts, query, gone);
    }
  };
  $('#cpForm', view)?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const r = await api('/coupons', { method: 'POST', body: { code: e.target.code.value } });
      toast(`‘${r.name}’ 쿠폰을 받았어요.`);
      render(view, parts, query, gone);
    } catch (err) { toast(errMsg(err)); }
  });
  $('#pfForm', view)?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    try {
      await api('/me', { method: 'PATCH', body: { ...fd, marketing: fd.marketing === 'on' } });
      await loadMe();
      toast('저장했어요.');
    } catch (err) { toast(errMsg(err)); }
  });
}
