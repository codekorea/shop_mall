import { handle, json, readJson, str, HttpError } from '../../lib/http.js';
import { requireUser } from '../../lib/auth.js';

// 쿠폰 코드 → 내용 (관리자 화면이 없는 샘플용 고정 목록)
const CODES = {
  HERKS2026: { name: '헉스 새해 2,000원 할인', kind: 'amount', value: 2000, min_total: 15000, max_discount: 0, days: 14 },
  WINTER15: { name: '겨울 아우터 15% 할인 (최대 8,000원)', kind: 'percent', value: 15, min_total: 40000, max_discount: 8000, days: 7 },
};

export const onRequestGet = handle(async ({ env, data }) => {
  const u = requireUser(data);
  const { results } = await env.DB.prepare('SELECT id, code, name, kind, value, min_total, max_discount, expires_at, used_order, created_at FROM shop_coupons WHERE user_id = ? ORDER BY used_order IS NOT NULL, expires_at').bind(u.id).all();
  return json({ ok: true, items: results });
});

// 쿠폰 등록 — { code }
export const onRequestPost = handle(async ({ request, env, data }) => {
  const u = requireUser(data);
  const code = str((await readJson(request)).code, 20).toUpperCase();
  const c = CODES[code];
  if (!c) throw new HttpError('bad_coupon', 404);
  const r = await env.DB.prepare(`INSERT OR IGNORE INTO shop_coupons (user_id, code, name, kind, value, min_total, max_discount, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', '+${c.days} days'))`)
    .bind(u.id, code, c.name, c.kind, c.value, c.min_total, c.max_discount).run();
  if (!r.meta.changes) throw new HttpError('coupon_owned', 409);
  return json({ ok: true, name: c.name });
});
