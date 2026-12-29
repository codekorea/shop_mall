import { handle, json, readJson, str, HttpError } from '../../../../lib/http.js';
import { STATUS, COURIERS } from '../../../../lib/shop.js';
import { orderWithItems, refundOrder } from '../../../../lib/orders.js';

/**
 * 주문 처리 — { status, courier, invoice, reason }
 *  - 배송중으로 바꾸려면 택배사 + 송장번호 필요
 *  - canceled / returned 로 바꾸면 환불(실결제면 토스 취소) · 재고 복구
 */
export const onRequestPatch = handle(async ({ request, env, params }) => {
  const o = await orderWithItems(env, 'code = ?', String(params.code));
  if (!o) throw new HttpError('not_found', 404);
  const b = await readJson(request);
  const status = String(b.status || o.status);
  if (!STATUS[status] || status === 'pending') throw new HttpError('bad_status');
  const courier = str(b.courier ?? o.courier, 20), invoice = str(b.invoice ?? o.invoice, 30).replace(/[^\dA-Za-z-]/g, '');
  if (['canceled', 'returned'].includes(o.status)) throw new HttpError('already_closed', 409);
  if (status === 'canceled' || status === 'returned') {
    await refundOrder(env, o, status, str(b.reason, 200) || (status === 'returned' ? '반품 승인' : '판매자 취소'));
    return json({ ok: true });
  }
  if (status === 'shipping' && (!COURIERS[courier] || !invoice)) throw new HttpError('invoice_required');
  const stamp = { shipping: ", shipped_at = COALESCE(shipped_at, datetime('now'))", delivered: ", delivered_at = COALESCE(delivered_at, datetime('now'))", confirmed: ", confirmed_at = COALESCE(confirmed_at, datetime('now'))" }[status] || '';
  const stmts = [env.DB.prepare(`UPDATE shop_orders SET status = ?, courier = ?, invoice = ?${stamp} WHERE id = ?`).bind(status, courier, invoice, o.id)];
  if (status === 'confirmed' && o.status !== 'confirmed') stmts.push(env.DB.prepare('UPDATE shop_users SET points = points + ? WHERE id = ?').bind(o.points_earned, o.user_id));
  await env.DB.batch(stmts);
  return json({ ok: true });
});
