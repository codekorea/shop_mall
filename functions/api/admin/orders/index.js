import { handle, json, str } from '../../../../lib/http.js';
import { STATUS, COURIERS } from '../../../../lib/shop.js';

// 주문 목록 — ?status=&q= (주문번호 · 받는 분 · 연락처 · 상품명)
export const onRequestGet = handle(async ({ request, env }) => {
  const p = new URL(request.url).searchParams;
  const where = ["o.status != 'pending'"], binds = [];
  const status = p.get('status');
  if (STATUS[status]) { where.push('o.status = ?'); binds.push(status); }
  const q = str(p.get('q'), 40);
  if (q) { where.push('(o.code LIKE ? OR o.name LIKE ? OR o.phone LIKE ? OR o.order_name LIKE ?)'); binds.push(`%${q}%`, `%${q}%`, `%${q.replace(/\D/g, '') || q}%`, `%${q}%`); }
  const { results } = await env.DB.prepare(`SELECT o.*, u.email FROM shop_orders o LEFT JOIN shop_users u ON u.id = o.user_id WHERE ${where.join(' AND ')} ORDER BY o.id DESC LIMIT 200`).bind(...binds).all();
  const items = results.length ? (await env.DB.prepare(`SELECT order_id, product_id, name, color, size, price, qty FROM shop_order_items WHERE order_id IN (${results.map(() => '?').join(',')})`).bind(...results.map((o) => o.id)).all()).results : [];
  return json({ ok: true, statuses: STATUS, couriers: Object.keys(COURIERS), items: results.map(({ pay_key, ...o }) => ({ ...o, items: items.filter((i) => i.order_id === o.id) })) });
});
