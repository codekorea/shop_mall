import { handle, json } from '../../../../lib/http.js';
import { loadCatalog } from '../../../../lib/shop.js';

// 상품 목록 (판매 중지 포함) + 옵션별 재고
export const onRequestGet = handle(async ({ env }) => {
  const list = await loadCatalog(env, { all: true });
  const { results } = await env.DB.prepare('SELECT product_id, color, size, qty FROM shop_stock').all();
  return json({ ok: true, items: list.map((p) => ({ ...p, options: results.filter((s) => s.product_id === p.id) })) });
});
