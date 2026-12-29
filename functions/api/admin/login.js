import { json, ip, rateLimit, handle, HttpError } from '../../../lib/http.js';
import { safeEqual, createSession, clearSession } from '../../../lib/admin.js';

export const onRequestPost = handle(async ({ request, env }) => {
  if (!env.ADMIN_PASSWORD) return json({ ok: false, error: 'admin_not_configured' }, 503);
  await rateLimit(env, `adm:${ip(request)}`, 10, 600);
  const { password = '' } = await request.json().catch(() => ({}));
  if (!(await safeEqual(password, env.ADMIN_PASSWORD))) {
    await new Promise((r) => setTimeout(r, 800));
    throw new HttpError('invalid_password', 401);
  }
  return json({ ok: true }, 200, { 'Set-Cookie': await createSession(env.ADMIN_PASSWORD) });
});

export const onRequestDelete = () => json({ ok: true }, 200, { 'Set-Cookie': clearSession() });
