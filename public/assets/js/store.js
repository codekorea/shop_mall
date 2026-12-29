/**
 * API 호출 + 화면 공통 상태 (로그인 회원, 장바구니 수, 찜, 상품 목록)
 */
const listeners = {};
/** 화면 이동 — 같은 주소면 다시 그림 */
export const go = (hash) => { if (location.hash === hash) emit('reroute'); else location.hash = hash; };
export const on = (ev, fn) => ((listeners[ev] ||= []).push(fn), fn);
export const emit = (ev, v) => (listeners[ev] || []).forEach((fn) => fn(v));

export const ERR = {
  login_required: '로그인이 필요해요.', out_of_stock: '재고가 부족해요.', bad_item: '옵션을 다시 선택해 주세요.', invalid_login: '이메일 또는 비밀번호가 맞지 않아요.',
  email_taken: '이미 가입된 이메일이에요.', weak_password: '비밀번호는 영문 + 숫자 8자 이상이에요.', bad_email: '이메일 형식을 확인해 주세요.', bad_name: '이름을 입력해 주세요.',
  agree_required: '필수 약관에 동의해 주세요.', too_many_requests: '잠시 후 다시 시도해 주세요.', bad_shipping: '배송지 정보(받는 분 · 휴대폰 · 주소)를 확인해 주세요.',
  bad_coupon: '사용할 수 없는 쿠폰이에요.', coupon_min: '쿠폰 최소 주문 금액이 모자라요.', coupon_owned: '이미 받은 쿠폰이에요.', cannot_cancel: '배송이 시작돼 취소할 수 없어요. 반품을 신청해 주세요.',
  cannot_return: '배송완료 후에 반품을 신청할 수 있어요.', return_expired: '반품 가능 기간(7일)이 지났어요.', review_short: '후기는 10자 이상 써 주세요.', cannot_review: '이미 후기를 썼거나 작성할 수 없는 주문이에요.',
  pay_failed: '결제 승인에 실패했어요.', amount_mismatch: '결제 금액이 주문 금액과 달라요.', network: '네트워크 오류예요. 잠시 후 다시 시도해 주세요.', server_error: '일시적인 오류예요. 잠시 후 다시 시도해 주세요.',
  empty_items: '선택한 상품이 없어요.', not_found: '찾을 수 없어요.',
};
export const errMsg = (e) => e?.data?.message || ERR[e?.message] || '처리하지 못했어요. 다시 시도해 주세요.';

export async function api(path, { method = 'GET', body } = {}) {
  let r;
  try {
    r = await fetch('/api' + path, {
      method, credentials: 'same-origin',
      headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' },
      body: method === 'GET' ? undefined : JSON.stringify(body || {}),
    });
  } catch { const e = new Error('network'); throw e; }
  const d = await r.json().catch(() => ({ ok: false, error: 'server_error' }));
  if (!d.ok) {
    const e = new Error(d.error || 'server_error');
    e.data = d; e.status = r.status;
    if (r.status === 401 && d.error === 'login_required') { state.me = null; emit('me'); }
    throw e;
  }
  return d;
}

export const state = { me: null, cart: 0, wish: new Set(), coupons: 0, orders: {}, catalog: [], byId: new Map(), cats: {}, ready: false };

export async function loadMe() {
  const d = await api('/me').catch(() => ({ user: null }));
  state.me = d.user;
  state.cart = d.cart || 0;
  state.wish = new Set(d.wish || []);
  state.coupons = d.coupons || 0;
  state.orders = d.orders || {};
  emit('me');
  return state.me;
}

export async function loadCatalog(force = false) {
  if (state.catalog.length && !force) return state.catalog;
  const d = await api('/catalog');
  state.catalog = d.items;
  state.byId = new Map(d.items.map((p) => [p.id, p]));
  state.cats = d.cats;
  emit('catalog');
  return state.catalog;
}

export const product = (id) => state.byId.get(Number(id));

/* 비회원 최근 검색어는 이 브라우저에만 */
const LS = 'shop_recent_q';
export const localRecent = {
  get() { try { return JSON.parse(localStorage.getItem(LS) || '[]'); } catch { return []; } },
  add(q) { try { const a = [q, ...this.get().filter((x) => x !== q)].slice(0, 10); localStorage.setItem(LS, JSON.stringify(a)); } catch { /* 저장 불가 */ } },
  remove(q) { try { localStorage.setItem(LS, JSON.stringify(q ? this.get().filter((x) => x !== q) : [])); } catch { /* 저장 불가 */ } },
};
