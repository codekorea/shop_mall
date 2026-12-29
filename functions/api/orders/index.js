import { handle, json, readJson, str, int, HttpError } from '../../../lib/http.js';
import { requireUser } from '../../../lib/auth.js';
import { priceLines, totals, STATUS } from '../../../lib/shop.js';
import { orderCode, reserveStock, markPaid, orderWithItems } from '../../../lib/orders.js';

// 내 주문 목록 (결제 전 주문 제외)
export const onRequestGet = handle(async ({ env, data }) => {
  const u = requireUser(data);
  const { results } = await env.DB.prepare("SELECT id, code, status, order_name, total, created_at, paid_at, courier, invoice FROM shop_orders WHERE user_id = ? AND status != 'pending' ORDER BY id DESC LIMIT 50").bind(u.id).all();
  const items = results.length ? (await env.DB.prepare(`SELECT order_id, product_id, name, color, size, price, qty, reviewed FROM shop_order_items WHERE order_id IN (${results.map(() => '?').join(',')})`).bind(...results.map((o) => o.id)).all()).results : [];
  return json({ ok: true, items: results.map((o) => ({ ...o, label: STATUS[o.status], items: items.filter((i) => i.order_id === o.id) })) });
});

/**
 * 주문서 → 결제 대기 주문 만들기
 * { items:[{product_id,color,size,qty}], from_cart, coupon_id, points, ship:{name,phone,zip,addr1,addr2,memo}, save_address, preview }
 * preview:true 면 금액만 계산해서 돌려줌 (주문서 화면의 실시간 합계)
 * 결제 금액이 0원(쿠폰 · 적립금으로 전액)이면 바로 결제 완료.
 */
export const onRequestPost = handle(async ({ request, env, data }) => {
  const u = requireUser(data);
  const b = await readJson(request);
  const lines = await priceLines(env, b.items);
  let coupon = null;
  if (b.coupon_id) {
    coupon = await env.DB.prepare("SELECT * FROM shop_coupons WHERE id = ? AND user_id = ? AND used_order IS NULL AND expires_at > datetime('now')").bind(int(b.coupon_id, 1), u.id).first();
    if (!coupon) throw new HttpError('bad_coupon');
  }
  const t = totals(lines, coupon, int(b.points, 0, 1e7), u.points);
  if (coupon && !t.discount) throw new HttpError('coupon_min', 400, { min: coupon.min_total });
  if (b.preview) return json({ ok: true, ...t });

  const s = b.ship || {};
  const ship = { name: str(s.name, 30), phone: str(s.phone, 20).replace(/[^\d]/g, ''), zip: str(s.zip, 10), addr1: str(s.addr1, 120), addr2: str(s.addr2, 120), memo: str(s.memo, 100) };
  if (!ship.name || !/^01\d{8,9}$/.test(ship.phone) || !ship.zip || !ship.addr1) throw new HttpError('bad_shipping');
  if (!b.agree) throw new HttpError('agree_required');

  const code = orderCode();
  const orderName = lines.length > 1 ? `${lines[0].name} 외 ${lines.length - 1}건` : lines[0].name;
  const r = await env.DB.prepare(`INSERT INTO shop_orders (code, user_id, order_name, subtotal, discount, coupon_id, points_used, shipping_fee, total, points_earned, name, phone, zip, addr1, addr2, memo, from_cart)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(code, u.id, orderName, t.subtotal, t.discount, coupon?.id ?? null, t.points, t.shipping, t.total, t.earn, ship.name, ship.phone, ship.zip, ship.addr1, ship.addr2, ship.memo, b.from_cart ? 1 : 0).run();
  const oid = r.meta.last_row_id;
  const stmts = lines.map((l) => env.DB.prepare('INSERT INTO shop_order_items (order_id, product_id, name, color, size, price, qty) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(oid, l.product_id, l.name, l.color, l.size, l.price, l.qty));
  if (b.save_address) stmts.push(env.DB.prepare('UPDATE shop_users SET zip = ?, addr1 = ?, addr2 = ?, phone = CASE WHEN phone = \'\' THEN ? ELSE phone END WHERE id = ?').bind(ship.zip, ship.addr1, ship.addr2, ship.phone, u.id));
  await env.DB.batch(stmts);

  if (t.total === 0) {
    const o = await orderWithItems(env, 'id = ?', oid);
    await reserveStock(env, o.items);
    await markPaid(env, o, { method: '적립금·쿠폰', key: '' });
    return json({ ok: true, code, total: 0, paid: true });
  }
  return json({ ok: true, code, total: t.total, orderName, customerKey: `herksfit_member_${u.id}_cust`, customerName: ship.name, customerEmail: u.is_demo ? '' : u.email, statuses: STATUS });
});
