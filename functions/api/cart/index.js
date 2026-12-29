import { handle, json, readJson, str, int, HttpError } from '../../../lib/http.js';
import { requireUser } from '../../../lib/auth.js';
import { loadCatalog, logEvent } from '../../../lib/shop.js';

const key = (b) => [int(b.product_id, 1), str(b.color, 20), str(b.size, 10)];

// 장바구니 — 옵션별 현재 재고와 함께
export const onRequestGet = handle(async ({ env, data }) => {
  const u = requireUser(data);
  const { results } = await env.DB.prepare(`SELECT c.product_id, c.color, c.size, c.qty, c.added_at, COALESCE(s.qty, 0) AS stock
    FROM shop_cart c LEFT JOIN shop_stock s ON s.product_id = c.product_id AND s.color = c.color AND s.size = c.size WHERE c.user_id = ? ORDER BY c.added_at DESC`).bind(u.id).all();
  return json({ ok: true, items: results });
});

// 담기 — 같은 옵션이면 수량을 더함 (재고 · 20개 한도)
export const onRequestPost = handle(async ({ request, env, data }) => {
  const u = requireUser(data);
  const b = await readJson(request);
  const [id, color, size] = key(b);
  const qty = int(b.qty, 1, 20);
  const p = (await loadCatalog(env)).find((x) => x.id === id);
  if (!p || !p.colors.some((c) => c.n === color) || !p.sizes.includes(size)) throw new HttpError('bad_item');
  const st = await env.DB.prepare('SELECT qty FROM shop_stock WHERE product_id = ? AND color = ? AND size = ?').bind(id, color, size).first();
  const cur = await env.DB.prepare('SELECT qty FROM shop_cart WHERE user_id = ? AND product_id = ? AND color = ? AND size = ?').bind(u.id, id, color, size).first();
  const want = Math.min(20, (cur?.qty || 0) + qty);
  if (!st || st.qty < want) throw new HttpError('out_of_stock', 409, { have: st?.qty || 0 });
  await env.DB.prepare(`INSERT INTO shop_cart (user_id, product_id, color, size, qty) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (user_id, product_id, color, size) DO UPDATE SET qty = excluded.qty, added_at = datetime('now')`).bind(u.id, id, color, size, want).run();
  await logEvent(env, { user_id: u.id, kind: 'cart', product_id: id });
  return json({ ok: true, qty: want });
});

// 수량 변경
export const onRequestPatch = handle(async ({ request, env, data }) => {
  const u = requireUser(data);
  const b = await readJson(request);
  const [id, color, size] = key(b);
  const qty = int(b.qty, 1, 20);
  const st = await env.DB.prepare('SELECT qty FROM shop_stock WHERE product_id = ? AND color = ? AND size = ?').bind(id, color, size).first();
  if (!st || st.qty < qty) throw new HttpError('out_of_stock', 409, { have: st?.qty || 0 });
  await env.DB.prepare('UPDATE shop_cart SET qty = ? WHERE user_id = ? AND product_id = ? AND color = ? AND size = ?').bind(qty, u.id, id, color, size).run();
  return json({ ok: true });
});

// 빼기 — { items: [{product_id,color,size}] }
export const onRequestDelete = handle(async ({ request, env, data }) => {
  const u = requireUser(data);
  const { items = [] } = await readJson(request);
  if (!Array.isArray(items) || !items.length) throw new HttpError('empty_items');
  await env.DB.batch(items.slice(0, 50).map((x) => env.DB.prepare('DELETE FROM shop_cart WHERE user_id = ? AND product_id = ? AND color = ? AND size = ?').bind(u.id, ...key(x))));
  return json({ ok: true });
});
