import { handle, json, ip, rateLimit } from '../../../lib/http.js';
import { hashPassword, createSession, welcomeStatements } from '../../../lib/auth.js';

// 체험 계정 — 방문자마다 새 회원을 만들어 바로 로그인 (장바구니 · 추천이 서로 섞이지 않게). 7일 지나면 정리.
export const onRequestPost = handle(async ({ request, env }) => {
  await rateLimit(env, `demo:${ip(request)}`, 10, 3600);
  const tag = crypto.randomUUID().slice(0, 8);
  const { hash, salt } = await hashPassword(crypto.randomUUID());
  const r = await env.DB.prepare("INSERT INTO shop_users (email, name, phone, pw_hash, pw_salt, is_demo, zip, addr1, addr2) VALUES (?, '체험회원', '01012345678', ?, ?, 1, '54999', '전북특별자치도 전주시 완산구 석구동 192', '헉스빌딩 3층')")
    .bind(`demo-${tag}@demo.herks`, hash, salt).run();
  const id = r.meta.last_row_id;
  const old = "SELECT id FROM shop_users WHERE is_demo = 1 AND created_at < datetime('now', '-7 days')";
  await env.DB.batch([
    ...welcomeStatements(env, id),
    ...['shop_cart', 'shop_wish', 'shop_events', 'shop_coupons', 'shop_sessions'].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE user_id IN (${old})`)),
    env.DB.prepare(`DELETE FROM shop_users WHERE id IN (${old}) AND id NOT IN (SELECT user_id FROM shop_orders)`),
  ]);
  return json({ ok: true }, 200, { 'Set-Cookie': await createSession(env, id) });
});
