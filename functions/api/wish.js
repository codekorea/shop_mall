import { handle, json, readJson, int, HttpError } from '../../lib/http.js';
import { requireUser } from '../../lib/auth.js';
import { logEvent } from '../../lib/shop.js';

// 찜 토글 — { product_id } → { on }
export const onRequestPost = handle(async ({ request, env, data }) => {
  const u = requireUser(data);
  const id = int((await readJson(request)).product_id, 1);
  if (!(await env.DB.prepare('SELECT 1 FROM shop_products WHERE id = ?').bind(id).first())) throw new HttpError('not_found', 404);
  const had = await env.DB.prepare('DELETE FROM shop_wish WHERE user_id = ? AND product_id = ?').bind(u.id, id).run();
  if (had.meta.changes) return json({ ok: true, on: false });
  await env.DB.prepare('INSERT INTO shop_wish (user_id, product_id) VALUES (?, ?)').bind(u.id, id).run();
  await logEvent(env, { user_id: u.id, kind: 'wish', product_id: id });
  return json({ ok: true, on: true });
});
