import { handle, json, readJson, int, str, HttpError } from '../../../../lib/http.js';
import { dropCatalogCache } from '../../../../lib/shop.js';

// 상품 수정 — { price, sale, active, name, tags, stock:[{color,size,qty}] }
export const onRequestPatch = handle(async ({ request, env, params }) => {
  const id = Number(params.id);
  const p = await env.DB.prepare('SELECT * FROM shop_products WHERE id = ?').bind(id).first();
  if (!p) throw new HttpError('not_found', 404);
  const b = await readJson(request);
  const price = b.price != null ? int(b.price, 100, 1e7) : p.price;
  const sale = b.sale != null ? int(b.sale, 100, 1e7) : p.sale;
  if (sale > price) throw new HttpError('sale_over_price');
  const name = b.name != null ? str(b.name, 60) || p.name : p.name;
  const tags = b.tags != null ? str(b.tags, 300).split(/[,\s#]+/).filter(Boolean).slice(0, 12).join(',') : p.tags;
  const stmts = [env.DB.prepare('UPDATE shop_products SET price = ?, sale = ?, active = ?, name = ?, tags = ? WHERE id = ?').bind(price, sale, b.active != null ? (b.active ? 1 : 0) : p.active, name, tags, id)];
  if (Array.isArray(b.stock)) for (const s of b.stock.slice(0, 100)) stmts.push(env.DB.prepare('UPDATE shop_stock SET qty = ? WHERE product_id = ? AND color = ? AND size = ?').bind(int(s.qty, 0, 99999), id, str(s.color, 20), str(s.size, 10)));
  await env.DB.batch(stmts);
  dropCatalogCache();
  return json({ ok: true });
});
