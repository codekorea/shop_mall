import { handle, json, readJson, str, HttpError } from '../../../lib/http.js';
import { requireUser } from '../../../lib/auth.js';

// 내 정보 + 장바구니 · 찜 · 쿠폰 개수 (헤더 배지용)
export const onRequestGet = handle(async ({ env, data }) => {
  const u = data.user;
  if (!u) return json({ ok: true, user: null });
  const [cart, wish, coupons, orders] = await env.DB.batch([
    env.DB.prepare('SELECT COALESCE(SUM(qty),0) AS n FROM shop_cart WHERE user_id = ?').bind(u.id),
    env.DB.prepare('SELECT product_id FROM shop_wish WHERE user_id = ?').bind(u.id),
    env.DB.prepare("SELECT COUNT(*) AS n FROM shop_coupons WHERE user_id = ? AND used_order IS NULL AND expires_at > datetime('now')").bind(u.id),
    env.DB.prepare("SELECT status, COUNT(*) AS n FROM shop_orders WHERE user_id = ? AND status != 'pending' GROUP BY status").bind(u.id),
  ]);
  return json({
    ok: true, user: u, cart: cart.results[0].n, wish: wish.results.map((x) => x.product_id), coupons: coupons.results[0].n,
    orders: Object.fromEntries(orders.results.map((x) => [x.status, x.n])),
  });
});

// 회원정보 · 기본 배송지 수정
export const onRequestPatch = handle(async ({ request, env, data }) => {
  const u = requireUser(data);
  const b = await readJson(request);
  const name = str(b.name ?? u.name, 30);
  if (!name) throw new HttpError('bad_name');
  await env.DB.prepare('UPDATE shop_users SET name = ?, phone = ?, zip = ?, addr1 = ?, addr2 = ?, marketing = ? WHERE id = ?')
    .bind(name, str(b.phone ?? u.phone, 20).replace(/[^\d]/g, ''), str(b.zip ?? u.zip, 10), str(b.addr1 ?? u.addr1, 120), str(b.addr2 ?? u.addr2, 120), b.marketing ?? u.marketing ? 1 : 0, u.id).run();
  return json({ ok: true });
});
