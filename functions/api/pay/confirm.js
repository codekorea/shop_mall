import { handle, json, readJson, str, int, HttpError } from '../../../lib/http.js';
import { requireUser } from '../../../lib/auth.js';
import { orderWithItems, reserveStock, releaseStock, markPaid, tossConfirm } from '../../../lib/orders.js';

/**
 * 토스페이먼츠 결제 승인 — 결제창 successUrl(/pay/success)에서 호출
 * 1) 주문 금액과 결제 금액이 같은지 (위변조 방지)  2) 재고 차감  3) 토스 승인 API  4) 실패하면 재고 복구
 */
export const onRequestPost = handle(async ({ request, env, data }) => {
  const u = requireUser(data);
  const b = await readJson(request);
  const paymentKey = str(b.paymentKey, 200), orderId = str(b.orderId, 64), amount = int(b.amount, 0, 1e9);
  const o = await orderWithItems(env, 'code = ? AND user_id = ?', orderId, u.id);
  if (!o) throw new HttpError('not_found', 404);
  if (o.status !== 'pending') {
    if (o.pay_key === paymentKey) return json({ ok: true, code: o.code }); // 새로고침 등 중복 호출
    throw new HttpError('already_processed', 409);
  }
  if (o.total !== amount) throw new HttpError('amount_mismatch', 400);
  await reserveStock(env, o.items);
  let pay;
  try {
    pay = await tossConfirm(env, paymentKey, orderId, amount);
  } catch (e) {
    await releaseStock(env, o.items);
    throw e;
  }
  const method = pay.easyPay?.provider ? `${pay.easyPay.provider}` : pay.method || '카드';
  const waiting = pay.status === 'WAITING_FOR_DEPOSIT';
  await markPaid(env, o, { method: waiting ? `가상계좌 ${pay.virtualAccount?.bankCode || ''} ${pay.virtualAccount?.accountNumber || ''}`.trim() : method, key: paymentKey, status: waiting ? 'waiting' : 'paid' });
  return json({ ok: true, code: o.code, waiting });
});
