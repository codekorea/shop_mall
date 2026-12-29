import { handle, json, HttpError } from '../../../lib/http.js';
import { requireUser } from '../../../lib/auth.js';
import { STATUS, COURIERS } from '../../../lib/shop.js';
import { orderWithItems } from '../../../lib/orders.js';

// 주문 상세 — 상태 단계, 송장 조회 링크
export const onRequestGet = handle(async ({ env, params, data }) => {
  const u = requireUser(data);
  const o = await orderWithItems(env, 'code = ? AND user_id = ?', String(params.code), u.id);
  if (!o) throw new HttpError('not_found', 404);
  const { pay_key, user_id, ...rest } = o;
  return json({ ok: true, order: { ...rest, label: STATUS[o.status], tracking: o.invoice && COURIERS[o.courier] ? COURIERS[o.courier] + encodeURIComponent(o.invoice) : '' } });
});
