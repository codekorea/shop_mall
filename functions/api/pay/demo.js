import { handle, json, readJson, str, HttpError } from '../../../lib/http.js';
import { requireUser } from '../../../lib/auth.js';
import { orderWithItems, reserveStock, markPaid } from '../../../lib/orders.js';

// 샘플 전용 "데모 결제" — 결제창 없이 바로 결제 완료 (DEMO_MODE=off 면 막힘)
export const onRequestPost = handle(async ({ request, env, data }) => {
  if (env.DEMO_MODE === 'off') throw new HttpError('not_found', 404);
  const u = requireUser(data);
  const code = str((await readJson(request)).code, 64);
  const o = await orderWithItems(env, "code = ? AND user_id = ? AND status = 'pending'", code, u.id);
  if (!o) throw new HttpError('not_found', 404);
  await reserveStock(env, o.items);
  await markPaid(env, o, { method: '데모결제', key: `demo_${code}` });
  return json({ ok: true, code });
});
