import { handle, json, readJson, str, ip, rateLimit, HttpError } from '../../../lib/http.js';
import { checkPassword, createSession, destroySession, clearCookie } from '../../../lib/auth.js';

export const onRequestPost = handle(async ({ request, env }) => {
  const b = await readJson(request);
  const email = str(b.email, 100).toLowerCase();
  await rateLimit(env, `login:${ip(request)}`, 10, 600);
  const u = await env.DB.prepare('SELECT id, pw_hash, pw_salt FROM shop_users WHERE email = ? AND is_demo = 0').bind(email).first();
  if (!u || !(await checkPassword(String(b.password || ''), u))) {
    await new Promise((r) => setTimeout(r, 600));
    throw new HttpError('invalid_login', 401);
  }
  return json({ ok: true }, 200, { 'Set-Cookie': await createSession(env, u.id) });
});

// 로그아웃
export const onRequestDelete = handle(async ({ request, env }) => {
  await destroySession(env, request);
  return json({ ok: true }, 200, { 'Set-Cookie': clearCookie() });
});
