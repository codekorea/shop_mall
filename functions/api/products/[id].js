import { handle, json, HttpError } from '../../../lib/http.js';
import { loadCatalog, logEvent, FREE_SHIP, SHIP_FEE } from '../../../lib/shop.js';

// 상품 상세 — 옵션별 재고, 후기, 비슷한 상품 · 함께 본 상품. 로그인 회원이면 조회 기록(추천에 씀)
export const onRequestGet = handle(async ({ env, params, data }) => {
  const id = Number(params.id);
  const catalog = await loadCatalog(env);
  const p = catalog.find((x) => x.id === id);
  if (!p) throw new HttpError('not_found', 404);
  const [stock, reviews, fits, also] = await env.DB.batch([
    env.DB.prepare('SELECT color, size, qty FROM shop_stock WHERE product_id = ?').bind(id),
    env.DB.prepare('SELECT id, author, rating, fit, option_text, body, created_at FROM shop_reviews WHERE product_id = ? ORDER BY created_at DESC LIMIT 50').bind(id),
    env.DB.prepare('SELECT fit, COUNT(*) AS n FROM shop_reviews WHERE product_id = ? GROUP BY fit').bind(id),
    // 이 상품을 본 회원들이 같이 본 상품
    env.DB.prepare(`SELECT e2.product_id AS id, COUNT(DISTINCT e2.user_id) AS n FROM shop_events e1 JOIN shop_events e2 ON e2.user_id = e1.user_id AND e2.kind = 'view' AND e2.product_id != e1.product_id
      WHERE e1.kind = 'view' AND e1.product_id = ? AND e1.user_id IS NOT NULL GROUP BY e2.product_id ORDER BY n DESC LIMIT 8`).bind(id),
  ]);
  const dist = [5, 4, 3, 2, 1].map((s) => reviews.results.filter((r) => r.rating === s).length);
  // 태그가 많이 겹치는 상품 (Jaccard)
  const similar = catalog.filter((x) => x.id !== id).map((x) => {
    const inter = x.tags.filter((t) => p.tags.includes(t)).length;
    return { id: x.id, s: inter / (x.tags.length + p.tags.length - inter) + (x.cat === p.cat ? 0.1 : 0) };
  }).sort((a, b) => b.s - a.s).slice(0, 10).map((x) => x.id);
  if (data.user) {
    // 같은 상품을 1분 안에 다시 열면 한 번만 기록
    const recent = await env.DB.prepare("SELECT 1 FROM shop_events WHERE user_id = ? AND kind = 'view' AND product_id = ? AND created_at > datetime('now', '-1 minutes')").bind(data.user.id, id).first();
    if (!recent) await logEvent(env, { user_id: data.user.id, kind: 'view', product_id: id });
  }
  return json({
    ok: true, product: p, stock: stock.results, reviews: reviews.results, dist,
    fits: Object.fromEntries(fits.results.map((x) => [x.fit, x.n])), similar, also: also.results.map((x) => x.id),
    shipping: { fee: SHIP_FEE, free: FREE_SHIP },
  });
});
