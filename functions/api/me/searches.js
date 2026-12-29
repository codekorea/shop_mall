import { handle, json, readJson, str } from '../../../lib/http.js';
import { requireUser } from '../../../lib/auth.js';

// 최근 검색어 (중복 제거, 최신순)
export const onRequestGet = handle(async ({ env, data }) => {
  const u = data.user;
  if (!u) return json({ ok: true, items: [] });
  const { results } = await env.DB.prepare("SELECT query AS q, MAX(created_at) AS at FROM shop_events WHERE user_id = ? AND kind = 'search' GROUP BY query ORDER BY at DESC LIMIT 12").bind(u.id).all();
  return json({ ok: true, items: results });
});

// 최근 검색어 지우기 — { q } 하나, 없으면 전부 (관심 태그 분석에서도 빠짐)
export const onRequestDelete = handle(async ({ request, env, data }) => {
  const u = requireUser(data);
  const b = await readJson(request);
  const q = str(b.q, 50);
  if (q) await env.DB.prepare("DELETE FROM shop_events WHERE user_id = ? AND kind = 'search' AND query = ?").bind(u.id, q).run();
  else await env.DB.prepare("DELETE FROM shop_events WHERE user_id = ? AND kind = 'search'").bind(u.id).run();
  return json({ ok: true });
});
