import { handle, json, readJson, str, ip, rateLimit, HttpError } from '../../../lib/http.js';
import { hashPassword, createSession, welcomeStatements } from '../../../lib/auth.js';

export const onRequestPost = handle(async ({ request, env }) => {
  const b = await readJson(request);
  const email = str(b.email, 100).toLowerCase(), name = str(b.name, 30), phone = str(b.phone, 20).replace(/[^\d]/g, ''), password = String(b.password || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError('bad_email');
  if (!name) throw new HttpError('bad_name');
  if (password.length < 8 || password.length > 64 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) throw new HttpError('weak_password');
  if (!b.agree) throw new HttpError('agree_required');
  await rateLimit(env, `signup:${ip(request)}`, 5, 3600);
  if (await env.DB.prepare('SELECT 1 FROM shop_users WHERE email = ?').bind(email).first()) throw new HttpError('email_taken', 409);
  const { hash, salt } = await hashPassword(password);
  const r = await env.DB.prepare('INSERT INTO shop_users (email, name, phone, pw_hash, pw_salt, marketing) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(email, name, phone, hash, salt, b.marketing ? 1 : 0).run();
  const id = r.meta.last_row_id;
  await env.DB.batch(welcomeStatements(env, id));
  return json({ ok: true }, 200, { 'Set-Cookie': await createSession(env, id) });
});
