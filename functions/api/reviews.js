import { handle, json, readJson, str, int, HttpError } from '../../lib/http.js';
import { requireUser } from '../../lib/auth.js';
import { REVIEW_POINTS, dropCatalogCache } from '../../lib/shop.js';

// 후기 작성 — 배송완료 · 구매확정 주문의 상품만, 옵션당 한 번. 적립금 500원.
export const onRequestPost = handle(async ({ request, env, data }) => {
  const u = requireUser(data);
  const b = await readJson(request);
  const code = str(b.code, 64), pid = int(b.product_id, 1), rating = int(b.rating, 1, 5), body = str(b.body, 1000);
  const fit = ['작아요', '정사이즈', '커요'].includes(b.fit) ? b.fit : '';
  if (body.length < 10) throw new HttpError('review_short');
  const item = await env.DB.prepare(`SELECT i.rowid AS rid, i.color, i.size FROM shop_order_items i JOIN shop_orders o ON o.id = i.order_id
    WHERE o.code = ? AND o.user_id = ? AND o.status IN ('delivered','confirmed') AND i.product_id = ? AND i.reviewed = 0 LIMIT 1`).bind(code, u.id, pid).first();
  if (!item) throw new HttpError('cannot_review', 409);
  const author = u.name.length > 1 ? u.name[0] + '*'.repeat(Math.min(2, u.name.length - 1)) : u.name;
  await env.DB.batch([
    env.DB.prepare('INSERT INTO shop_reviews (product_id, user_id, author, rating, fit, option_text, body) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(pid, u.id, author, rating, fit, `${item.color} / ${item.size}`, body),
    env.DB.prepare('UPDATE shop_order_items SET reviewed = 1 WHERE rowid = ?').bind(item.rid),
    env.DB.prepare('UPDATE shop_users SET points = points + ? WHERE id = ?').bind(REVIEW_POINTS, u.id),
  ]);
  dropCatalogCache();
  return json({ ok: true, points: REVIEW_POINTS });
});
