import { json } from '../../../lib/http.js';
import { orderWithItems, tossGet } from '../../../lib/orders.js';

// 토스페이먼츠 웹훅 (가상계좌 입금 등) — 토스 개발자센터에 https://도메인/api/pay/webhook 등록.
// 본문을 그대로 믿지 않고 결제 조회 API 로 상태를 다시 확인함.
export async function onRequestPost({ request, env }) {
  const b = await request.json().catch(() => ({}));
  const orderId = b.data?.orderId || b.orderId;
  if (!orderId) return json({ ok: true });
  const o = await orderWithItems(env, "code = ? AND status = 'waiting'", String(orderId));
  if (!o || !o.pay_key) return json({ ok: true });
  const pay = await tossGet(env, o.pay_key).catch(() => null);
  if (pay?.status === 'DONE') await env.DB.prepare("UPDATE shop_orders SET status = 'paid', paid_at = datetime('now') WHERE id = ? AND status = 'waiting'").bind(o.id).run();
  return json({ ok: true });
}
