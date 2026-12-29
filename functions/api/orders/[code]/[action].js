import { handle, json, readJson, str, HttpError } from '../../../../lib/http.js';
import { requireUser } from '../../../../lib/auth.js';
import { orderWithItems, refundOrder } from '../../../../lib/orders.js';

/**
 * POST /api/orders/:code/cancel   — 배송 전(결제완료 · 상품준비중 · 입금대기) 즉시 취소 + 환불
 * POST /api/orders/:code/return   — 배송완료 후 7일 안 반품 신청 (관리자가 승인하면 환불)
 * POST /api/orders/:code/confirm  — 구매확정 → 적립금 지급
 * POST /api/orders/:code/simulate — (샘플 전용) 배송 단계를 한 단계씩 진행해 보기
 */
export const onRequestPost = handle(async ({ request, env, params, data }) => {
  const u = requireUser(data);
  const o = await orderWithItems(env, 'code = ? AND user_id = ?', String(params.code), u.id);
  if (!o) throw new HttpError('not_found', 404);
  const b = await readJson(request);
  const reason = str(b.reason, 200);

  switch (params.action) {
    case 'cancel':
      if (!['paid', 'preparing', 'waiting'].includes(o.status)) throw new HttpError('cannot_cancel', 409);
      await refundOrder(env, o, 'canceled', reason || '고객 취소');
      return json({ ok: true, status: 'canceled' });
    case 'return': {
      if (o.status !== 'delivered') throw new HttpError('cannot_return', 409);
      if (Date.now() - Date.parse(o.delivered_at.replace(' ', 'T') + 'Z') > 7 * 864e5) throw new HttpError('return_expired', 409);
      await env.DB.prepare("UPDATE shop_orders SET status = 'return_req', cancel_reason = ? WHERE id = ?").bind(reason || '단순 변심', o.id).run();
      return json({ ok: true, status: 'return_req' });
    }
    case 'confirm':
      if (o.status !== 'delivered') throw new HttpError('cannot_confirm', 409);
      await env.DB.batch([
        env.DB.prepare("UPDATE shop_orders SET status = 'confirmed', confirmed_at = datetime('now') WHERE id = ? AND status = 'delivered'").bind(o.id),
        env.DB.prepare('UPDATE shop_users SET points = points + ? WHERE id = ?').bind(o.points_earned, u.id),
      ]);
      return json({ ok: true, status: 'confirmed', points: o.points_earned });
    case 'simulate': {
      if (env.DEMO_MODE === 'off') throw new HttpError('not_found', 404);
      const next = { paid: 'preparing', preparing: 'shipping', shipping: 'delivered' }[o.status];
      if (!next) throw new HttpError('cannot_simulate', 409);
      const inv = String(Math.floor(1e11 + Math.random() * 9e11));
      const set = { preparing: '', shipping: ", courier = 'CJ대한통운', invoice = ?, shipped_at = datetime('now')", delivered: ", delivered_at = datetime('now')" }[next];
      const st = env.DB.prepare(`UPDATE shop_orders SET status = ?${set} WHERE id = ?`);
      await (next === 'shipping' ? st.bind(next, inv, o.id) : st.bind(next, o.id)).run();
      return json({ ok: true, status: next });
    }
    default:
      throw new HttpError('not_found', 404);
  }
});
