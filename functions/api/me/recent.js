import { handle, json } from '../../../lib/http.js';

// 최근 본 상품 (중복 제거, 최신순 20개)
export const onRequestGet = handle(async ({ env, data }) => {
  const u = data.user;
  if (!u) return json({ ok: true, ids: [] });
  const { results } = await env.DB.prepare("SELECT product_id, MAX(id) AS last FROM shop_events WHERE user_id = ? AND kind = 'view' GROUP BY product_id ORDER BY last DESC LIMIT 20").bind(u.id).all();
  return json({ ok: true, ids: results.map((x) => x.product_id) });
});
