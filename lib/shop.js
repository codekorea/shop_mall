/**
 * 쇼핑몰 핵심 로직 — 상품 목록, 검색, 관심 태그 분석 · 추천, 주문 금액 계산
 */
import { HttpError } from './http.js';

export const CATS = { outer: '아우터', top: '상의', knit: '니트·가디건', bottom: '바지', skirt: '원피스·스커트', training: '트레이닝' };
export const SHIP_FEE = 3000;
export const FREE_SHIP = 50000;
export const POINT_RATE = 0.01;
export const REVIEW_POINTS = 500;

/* ───────── 상품 목록 (isolate 메모리에 20초 캐시) ───────── */
let cache = { at: 0, list: null };
export const dropCatalogCache = () => { cache = { at: 0, list: null }; };

export async function loadCatalog(env, { all = false } = {}) {
  if (!all && cache.list && Date.now() - cache.at < 20000) return cache.list;
  const [{ results: rows }, { results: stock }, { results: rev }] = await env.DB.batch([
    env.DB.prepare(`SELECT id, name, cat, price, sale, colors, sizes, tags, art, images, material, description, sold, active, created_at FROM shop_products ${all ? '' : 'WHERE active = 1'} ORDER BY id`),
    env.DB.prepare('SELECT product_id, color, size, qty FROM shop_stock'),
    env.DB.prepare('SELECT product_id, COUNT(*) AS n, AVG(rating) AS avg FROM shop_reviews GROUP BY product_id'),
  ]);
  const st = new Map(), rv = new Map(rev.map((x) => [x.product_id, x]));
  for (const s of stock) {
    if (!st.has(s.product_id)) st.set(s.product_id, []);
    st.get(s.product_id).push(s);
  }
  const now = Date.now();
  const list = rows.map((p) => {
    const s = st.get(p.id) || [];
    const r = rv.get(p.id);
    return {
      id: p.id, name: p.name, cat: p.cat, price: p.price, sale: p.sale,
      colors: JSON.parse(p.colors), sizes: JSON.parse(p.sizes), tags: p.tags.split(',').filter(Boolean),
      art: JSON.parse(p.art || '{}'), images: JSON.parse(p.images || '[]'), material: p.material, description: p.description,
      sold: p.sold, active: p.active, created_at: p.created_at,
      isNew: now - Date.parse(p.created_at.replace(' ', 'T') + 'Z') < 14 * 864e5,
      stock: s.reduce((a, x) => a + x.qty, 0),
      soldOutOptions: s.filter((x) => x.qty === 0).map((x) => `${x.color}/${x.size}`),
      reviews: r?.n || 0, rating: r ? Math.round(r.avg * 10) / 10 : 0,
    };
  });
  if (!all) cache = { at: Date.now(), list };
  return list;
}

/* ───────── 검색 ───────── */
// 사람들이 실제로 치는 말 → 상품 태그 (태그 그 자체는 자동으로 인식)
const SYN = {
  후드: '후드티', 후디: '후드티', 후드티셔츠: '후드티', hoodie: '후드티', 맨투맨티: '맨투맨', 스웻: '맨투맨', 스웻셔츠: '맨투맨', 스웨트셔츠: '맨투맨', sweatshirt: '맨투맨',
  청바지: '청바지', 진: '데님', 진청: '데님', jeans: '청바지', denim: '데님', 치마: '스커트', skirt: '스커트', 원피: '원피스', dress: '원피스',
  패딩점퍼: '패딩', 점퍼: '패딩', 다운: '덕다운', padding: '패딩', 스웨터: '니트', 니트티: '니트', knit: '니트', sweater: '니트', 폴라: '터틀넥', 목폴라: '터틀넥', 폴라티: '터틀넥',
  반팔: '반팔티', 반팔티셔츠: '반팔티', 티: '티셔츠', 티셔츠: '티셔츠', tee: '티셔츠', 긴팔: '긴팔티', 롱슬리브: '긴팔티', 민소매: '나시', 슬리브리스: '나시', 조거: '조거팬츠',
  츄리닝: '트레이닝', 추리닝: '트레이닝', 트레이닝복: '트레이닝', 운동복: '운동', 골덴: '코듀로이', 플리스: '후리스', fleece: '후리스', 보아: '뽀글이', 남방: '셔츠', shirt: '셔츠',
  코트: '코트', coat: '코트', 자켓: '자켓', 재킷: '자켓', jacket: '자켓', 반바지: '반바지', 숏팬츠: '반바지', 바람막이: '바람막이', 아노락: '아노락', 조끼: '조끼', vest: '조끼',
  출근: '출근룩', 오피스룩: '출근룩', 하객룩: '미니멀', 겨울옷: '겨울', 여름옷: '여름', 봄옷: '봄', 가을옷: '가을', 따뜻한: '따뜻한', 루즈핏: '오버핏', 빅사이즈: '오버핏',
  카라: '카라티', 피케티: '피케', 와이드팬츠: '와이드', 와이드바지: '와이드', 집업후드: '후드집업', 후드집업: '후드집업', 셔츠원피스: '셔츠원피스', 롱치마: '롱스커트', 미니스커트: '미니',
};
const COLOR_SYN = {
  검정: '블랙', 검은: '블랙', 검정색: '블랙', 블랙: '블랙', black: '블랙', 흰: '화이트', 흰색: '화이트', 하양: '화이트', 화이트: '화이트', white: '화이트',
  회색: '그레이', 그레이: '그레이', gray: '그레이', grey: '그레이', 남색: '네이비', 네이비: '네이비', navy: '네이비', 베이지: '베이지', beige: '베이지', 아이보리: '아이보리',
  갈색: '브라운', 브라운: '브라운', brown: '브라운', 초록: '그린', 초록색: '그린', 그린: '그린', green: '그린', 카키: '카키', 분홍: '핑크', 핑크: '핑크', pink: '핑크',
  하늘색: '스카이블루', 스카이블루: '스카이블루', 빨강: '레드', 빨간: '레드', 레드: '레드', red: '레드', 보라: '라벤더', 라벤더: '라벤더', 민트: '민트', 크림: '크림',
  차콜: '차콜', 멜란지: '멜란지', 버건디: '버건디', 와인: '버건디', 연청: '연청', 중청: '중청',
};
const STOP = new Set(['추천', '싼', '저렴한', '예쁜', '이쁜', '옷', '여자', '남자', '여성', '남성', '공용', '것', '좀', '거', '용']);

const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

/** 검색어 → { terms: 상품 태그/단어, colors, maxPrice, tags: 관심 태그 } */
export function parseQuery(q, vocab) {
  let text = norm(q);
  let maxPrice = 0;
  // "2만원 이하", "만원대", "15000원"
  text = text.replace(/(\d+(?:\.\d+)?)?\s*만\s*원?\s*(이하|미만|아래|대|까지)?/g, (m, n, w) => {
    const v = (n ? Number(n) : 1) * 10000;
    maxPrice = w === '대' ? v + 9999 : v; return ' ';
  }).replace(/(\d{4,6})\s*원\s*(이하|미만|아래|까지)?/g, (m, n) => { maxPrice = Number(n); return ' '; });
  const terms = [], colors = [], tags = [];
  const vocabSorted = [...vocab].sort((a, b) => b.length - a.length);
  for (let tok of text.split(' ').filter(Boolean)) {
    if (STOP.has(tok)) continue;
    if (COLOR_SYN[tok]) { colors.push(COLOR_SYN[tok]); continue; }
    const mapped = SYN[tok] || (vocab.has(tok) ? tok : null);
    if (mapped) { terms.push(mapped); tags.push(mapped); continue; }
    // 띄어쓰기 없는 말 ("기모후드티") → 아는 태그 단어로 쪼개기
    const parts = [];
    let rest = tok;
    for (const [k, v] of [...Object.entries(COLOR_SYN)].sort((a, b) => b[0].length - a[0].length)) if (k.length > 1 && rest.includes(k)) { colors.push(v); rest = rest.replace(k, ' '); }
    for (const [k, v] of Object.entries(SYN).sort((a, b) => b[0].length - a[0].length)) if (k.length > 1 && rest.includes(k)) { parts.push(v); rest = rest.replace(k, ' '); }
    for (const w of vocabSorted) if (w.length > 1 && rest.includes(w)) { parts.push(w); rest = rest.replace(w, ' '); }
    if (parts.length) { terms.push(...parts); tags.push(...parts); }
    const left = rest.trim();
    if (left.length > 1 || (!parts.length && left)) terms.push(...left.split(' ').filter((x) => x.length > 0 && !STOP.has(x)));
  }
  return { terms: [...new Set(terms)], colors: [...new Set(colors)], maxPrice, tags: [...new Set(tags)] };
}

export const vocabOf = (catalog) => new Set(catalog.flatMap((p) => p.tags));

function termScore(p, t) {
  let s = 0;
  const name = p.name.toLowerCase();
  if (name.includes(t)) s += 5;
  if (p.tags.includes(t)) s += 4;
  else if (p.tags.some((g) => g.includes(t) || (t.length > 1 && t.includes(g) && g.length > 1))) s += 2;
  if (CATS[p.cat].includes(t)) s += 2;
  if (p.material.includes(t)) s += 1;
  if (p.description.includes(t)) s += 0.5;
  return s;
}

/**
 * @returns {{ items, total, facets, related, parsed, relaxed }}
 */
export function search(catalog, params) {
  const vocab = vocabOf(catalog);
  const parsed = parseQuery(params.q || '', vocab);
  const color = params.color ? [params.color] : parsed.colors;
  const max = params.max || parsed.maxPrice || 0;
  const min = params.min || 0;
  let relaxed = false;

  const base = catalog.filter((p) =>
    (!params.cat || p.cat === params.cat) &&
    (!params.tag || p.tags.includes(params.tag)) &&
    (!color.length || p.colors.some((c) => color.includes(c.n))) &&
    (!params.size || p.sizes.includes(params.size) || p.sizes.includes('FREE')) &&
    (!max || p.sale <= max) && (!min || p.sale >= min) &&
    (!params.sale || p.sale < p.price * 0.65));

  const score = (p, mode) => {
    if (!parsed.terms.length) return 1;
    const each = parsed.terms.map((t) => termScore(p, t));
    if (mode === 'and' && each.some((x) => x === 0)) return 0;
    return each.reduce((a, b) => a + b, 0);
  };
  let scored = base.map((p) => ({ p, s: score(p, 'and') })).filter((x) => x.s > 0);
  if (!scored.length && parsed.terms.length) {
    relaxed = true; // 모든 단어가 맞는 상품이 없으면 하나라도 맞는 상품
    scored = base.map((p) => ({ p, s: score(p, 'or') })).filter((x) => x.s > 0);
  }
  const sorters = {
    rec: (a, b) => b.s + Math.log10(b.p.sold + 1) / 4 + (b.p.images.length ? 0.4 : 0) - (a.s + Math.log10(a.p.sold + 1) / 4 + (a.p.images.length ? 0.4 : 0)),
    best: (a, b) => b.p.sold - a.p.sold,
    new: (a, b) => b.p.created_at.localeCompare(a.p.created_at),
    low: (a, b) => a.p.sale - b.p.sale,
    high: (a, b) => b.p.sale - a.p.sale,
    review: (a, b) => b.p.reviews - a.p.reviews || b.p.rating - a.p.rating,
    discount: (a, b) => (1 - b.p.sale / b.p.price) - (1 - a.p.sale / a.p.price),
  };
  scored.sort(sorters[params.sort] || sorters.rec);
  const items = scored.map((x) => x.p);

  const count = (fn) => { const m = {}; for (const p of items) for (const k of fn(p)) m[k] = (m[k] || 0) + 1; return m; };
  const used = new Set([...parsed.terms, params.tag].filter(Boolean));
  const related = Object.entries(count((p) => p.tags)).filter(([t]) => !used.has(t)).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([t]) => t);
  return {
    items, total: items.length, relaxed, parsed: { ...parsed, colors: color, maxPrice: max },
    facets: { cat: count((p) => [p.cat]), color: count((p) => p.colors.map((c) => c.n)), size: count((p) => p.sizes) },
    related,
  };
}

/* ───────── 관심 태그 분석 · 추천 ───────── */
const KIND_W = { search: 3, view: 1, cart: 2, wish: 2.5, buy: 4 };
const HALF_LIFE_DAYS = 10;

/** 회원의 최근 60일 행동 → 태그별 점수 (최근일수록 큰 가중치) */
export async function interestProfile(env, userId, catalog) {
  const { results } = await env.DB.prepare(
    "SELECT kind, product_id, tags, created_at FROM shop_events WHERE user_id = ? AND created_at > datetime('now', '-60 days') ORDER BY id DESC LIMIT 500",
  ).bind(userId).all();
  const byId = new Map(catalog.map((p) => [p.id, p]));
  const score = {}, why = {};
  const now = Date.now();
  for (const e of results) {
    const age = (now - Date.parse(e.created_at.replace(' ', 'T') + 'Z')) / 864e5;
    const w = (KIND_W[e.kind] || 1) * 0.5 ** (age / HALF_LIFE_DAYS);
    const tags = e.kind === 'search' ? e.tags.split(',').filter(Boolean) : byId.get(e.product_id)?.tags || [];
    for (const t of tags) {
      score[t] = (score[t] || 0) + w;
      (why[t] ||= { search: 0, view: 0, cart: 0, wish: 0, buy: 0 })[e.kind]++;
    }
  }
  const tags = Object.entries(score).sort((a, b) => b[1] - a[1]).map(([tag, s]) => ({ tag, score: Math.round(s * 100) / 100, why: why[tag] }));
  return { tags, events: results.length, viewed: new Set(results.filter((e) => e.kind === 'view').map((e) => e.product_id)) };
}

/** 같은 상품에 같이 붙는 태그 — "이런 태그는 어때요?" */
export function coTags(catalog, seeds, exclude, n = 8) {
  const m = {};
  for (const p of catalog) {
    const hit = p.tags.filter((t) => seeds.includes(t)).length;
    if (!hit) continue;
    for (const t of p.tags) if (!exclude.has(t)) m[t] = (m[t] || 0) + hit;
  }
  return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n).map(([t]) => t);
}

export async function popularSearches(env, days = 7) {
  const q = (from, to) => env.DB.prepare(
    `SELECT lower(trim(query)) AS q, COUNT(*) AS n FROM shop_events WHERE kind = 'search' AND (results IS NULL OR results > 0)
     AND created_at > datetime('now', '-${from} days') AND created_at <= datetime('now', '-${to} days') AND length(trim(query)) BETWEEN 1 AND 20
     GROUP BY lower(trim(query)) ORDER BY n DESC LIMIT 20`);
  const [{ results: now }, { results: prev }] = await env.DB.batch([q(days, 0), q(days * 2, days)]);
  const prevRank = new Map(prev.map((x, i) => [x.q, i]));
  return now.slice(0, 10).map((x, i) => ({ q: x.q, n: x.n, change: prevRank.has(x.q) ? prevRank.get(x.q) - i : null }));
}

/**
 * 추천: 관심 태그 점수 합이 큰 상품 (장바구니 · 구매한 상품 제외), 이유 태그와 함께.
 * 기록이 거의 없으면 많이 팔린 상품 + 지금 많이 찾는 태그.
 */
export async function recommend(env, user, catalog, { limit = 12 } = {}) {
  const popular = await popularSearches(env);
  const vocab = vocabOf(catalog);
  const trendTags = [...new Set(popular.flatMap((x) => parseQuery(x.q, vocab).tags))].slice(0, 8);
  const best = [...catalog].sort((a, b) => b.sold - a.sold);
  if (!user) return { personalized: false, tags: [], related: trendTags, trendTags, products: best.slice(0, limit).map((p) => ({ id: p.id, reason: '인기' })), popular };

  const prof = await interestProfile(env, user.id, catalog);
  const owned = new Set((await env.DB.batch([
    env.DB.prepare('SELECT product_id FROM shop_cart WHERE user_id = ?').bind(user.id),
    env.DB.prepare("SELECT DISTINCT i.product_id FROM shop_order_items i JOIN shop_orders o ON o.id = i.order_id WHERE o.user_id = ? AND o.status NOT IN ('pending','canceled')").bind(user.id),
  ])).flatMap((r) => r.results.map((x) => x.product_id)));
  const top = prof.tags.slice(0, 10);
  if (!top.length) return { personalized: false, tags: [], related: trendTags, trendTags, products: best.slice(0, limit).map((p) => ({ id: p.id, reason: '인기' })), popular, events: prof.events };

  const w = Object.fromEntries(top.map((t) => [t.tag, t.score]));
  const scored = catalog.filter((p) => !owned.has(p.id) && p.stock > 0).map((p) => {
    let s = 0, reason = '', rs = 0;
    for (const t of p.tags) if (w[t]) { s += w[t]; if (w[t] > rs) { rs = w[t]; reason = t; } }
    s = s / Math.sqrt(p.tags.length) + Math.log10(p.sold + 1) * 0.05;
    if (prof.viewed.has(p.id)) s *= 0.8;
    return { id: p.id, s, reason };
  }).filter((x) => x.reason).sort((a, b) => b.s - a.s);
  const products = scored.slice(0, limit).map(({ id, reason }) => ({ id, reason }));
  // 모자라면 인기 상품으로 채움
  for (const p of best) { if (products.length >= limit) break; if (!owned.has(p.id) && !products.some((x) => x.id === p.id)) products.push({ id: p.id, reason: '인기' }); }
  const mine = new Set(top.map((t) => t.tag));
  return {
    personalized: true, tags: top, related: coTags(catalog, top.slice(0, 3).map((t) => t.tag), mine, 8), trendTags, products, popular, events: prof.events,
  };
}

/* ───────── 주문 금액 ───────── */
/** 담은 상품 검증 (판매 중 · 옵션 존재 · 재고) → 줄별 가격 */
export async function priceLines(env, items) {
  if (!Array.isArray(items) || !items.length || items.length > 30) throw new HttpError('empty_items');
  const catalog = await loadCatalog(env);
  const byId = new Map(catalog.map((p) => [p.id, p]));
  const keys = items.map((x) => [Number(x.product_id), String(x.color), String(x.size)]);
  const stock = await env.DB.batch(keys.map(([id, c, z]) => env.DB.prepare('SELECT qty FROM shop_stock WHERE product_id = ? AND color = ? AND size = ?').bind(id, c, z)));
  return items.map((x, i) => {
    const p = byId.get(Number(x.product_id));
    const qty = Math.floor(Number(x.qty));
    if (!p || !p.colors.some((c) => c.n === x.color) || !p.sizes.includes(x.size) || !(qty >= 1 && qty <= 20)) throw new HttpError('bad_item', 400, { product_id: x.product_id });
    const have = stock[i].results[0]?.qty ?? 0;
    if (have < qty) throw new HttpError('out_of_stock', 409, { product_id: p.id, name: p.name, color: x.color, size: x.size, have });
    return { product_id: p.id, name: p.name, color: x.color, size: x.size, qty, price: p.sale, list: p.price };
  });
}

export function couponDiscount(c, subtotal) {
  if (!c || subtotal < c.min_total) return 0;
  if (c.kind === 'amount') return Math.min(c.value, subtotal);
  const d = Math.floor((subtotal * c.value) / 100 / 10) * 10;
  return c.max_discount ? Math.min(d, c.max_discount) : d;
}

export function totals(lines, coupon, pointsWanted, userPoints) {
  const subtotal = lines.reduce((a, l) => a + l.price * l.qty, 0);
  const discount = couponDiscount(coupon, subtotal);
  const shipping = subtotal >= FREE_SHIP ? 0 : SHIP_FEE;
  const before = subtotal - discount + shipping;
  const points = Math.max(0, Math.min(Math.floor(pointsWanted || 0), userPoints, before));
  return { subtotal, discount, shipping, points, total: before - points, earn: Math.floor((before - points) * POINT_RATE) };
}

export const STATUS = {
  pending: '결제대기', paid: '결제완료', preparing: '상품준비중', shipping: '배송중', delivered: '배송완료',
  confirmed: '구매확정', canceled: '주문취소', return_req: '반품신청', returned: '반품완료',
};

export const COURIERS = {
  CJ대한통운: 'https://trace.cjlogistics.com/next/tracking.html?wblNo=',
  롯데택배: 'https://www.lotteglogis.com/home/reservation/tracking/linkView?InvNo=',
  한진택배: 'https://www.hanjin.com/kor/CMS/DeliveryMgr/WaybillResult.do?mCode=MN038&schLang=KR&wblnumText2=',
  우체국택배: 'https://service.epost.go.kr/trace.RetrieveDomRigiTraceList.comm?sid1=',
  로젠택배: 'https://www.ilogen.com/web/personal/trace/',
};

/** 이벤트 기록 (실패해도 화면 동작에는 영향 없음) */
export async function logEvent(env, e) {
  try {
    await env.DB.prepare('INSERT INTO shop_events (user_id, kind, product_id, query, tags, results) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(e.user_id ?? null, e.kind, e.product_id ?? null, e.query ?? null, e.tags ?? '', e.results ?? null).run();
  } catch (err) { console.error('event', err); }
}
