import { handle, json, str } from '../../../lib/http.js';

// 회원 목록 — 주문 수 · 구매 금액 · 최근 검색어 (체험 계정은 ?demo=1 일 때만)
export const onRequestGet = handle(async ({ request, env }) => {
  const p = new URL(request.url).searchParams;
  const q = str(p.get('q'), 40);
  const { results } = await env.DB.prepare(`SELECT u.id, u.email, u.name, u.phone, u.points, u.marketing, u.is_demo, u.created_at,
      (SELECT COUNT(*) FROM shop_orders o WHERE o.user_id = u.id AND o.status NOT IN ('pending','canceled')) AS orders,
      (SELECT COALESCE(SUM(total),0) FROM shop_orders o WHERE o.user_id = u.id AND o.status NOT IN ('pending','canceled','returned')) AS spent,
      (SELECT group_concat(query, ', ') FROM (SELECT query FROM shop_events e WHERE e.user_id = u.id AND e.kind = 'search' ORDER BY e.id DESC LIMIT 5)) AS searches
    FROM shop_users u WHERE (? = '1' OR u.is_demo = 0) AND (? = '' OR u.email LIKE ? OR u.name LIKE ?) ORDER BY u.id DESC LIMIT 200`)
    .bind(p.get('demo') || '', q, `%${q}%`, `%${q}%`).all();
  return json({ ok: true, items: results });
});
