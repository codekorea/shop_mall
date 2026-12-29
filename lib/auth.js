/**
 * 회원 인증
 * - 비밀번호: PBKDF2-SHA256 (10만 회) + 회원별 salt
 * - 세션: 무작위 토큰을 HttpOnly 쿠키로, DB 에는 토큰의 SHA-256 만 (DB 가 새도 세션 탈취 불가)
 */
import { HttpError } from './http.js';

export const COOKIE = 'shop_sid';
const TTL_DAYS = 30;
const enc = new TextEncoder();
const hexOf = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const randomHex = (n) => hexOf(crypto.getRandomValues(new Uint8Array(n)));
const sha256 = async (s) => hexOf(await crypto.subtle.digest('SHA-256', enc.encode(s)));

export async function hashPassword(password, salt = randomHex(16)) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100000 }, key, 256);
  return { hash: hexOf(bits), salt };
}

export async function checkPassword(password, user) {
  const { hash } = await hashPassword(password, user.pw_salt);
  // 길이가 같은 hex 끼리 상수 시간 비교
  let diff = hash.length ^ user.pw_hash.length;
  for (let i = 0; i < hash.length; i++) diff |= hash.charCodeAt(i) ^ (user.pw_hash.charCodeAt(i) || 0);
  return diff === 0;
}

export async function createSession(env, userId) {
  const token = randomHex(32);
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO shop_sessions (token_hash, user_id, expires_at) VALUES (?, ?, datetime('now', '+${TTL_DAYS} days'))`).bind(await sha256(token), userId),
    env.DB.prepare("DELETE FROM shop_sessions WHERE expires_at < datetime('now')"),
  ]);
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${TTL_DAYS * 86400}`;
}

export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;

const tokenOf = (request) => (request.headers.get('Cookie') || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]{64})`))?.[1];

export async function destroySession(env, request) {
  const t = tokenOf(request);
  if (t) await env.DB.prepare('DELETE FROM shop_sessions WHERE token_hash = ?').bind(await sha256(t)).run();
}

export const USER_COLS = 'u.id, u.email, u.name, u.phone, u.points, u.zip, u.addr1, u.addr2, u.marketing, u.is_demo, u.created_at';

export async function currentUser(env, request) {
  const t = tokenOf(request);
  if (!t) return null;
  return env.DB.prepare(`SELECT ${USER_COLS} FROM shop_sessions s JOIN shop_users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > datetime('now')`)
    .bind(await sha256(t)).first();
}

export function requireUser(data) {
  if (!data.user) throw new HttpError('login_required', 401);
  return data.user;
}

/** 가입 축하 쿠폰 + 적립금 */
export function welcomeStatements(env, userId) {
  const exp = "datetime('now', '+30 days')";
  return [
    env.DB.prepare(`INSERT OR IGNORE INTO shop_coupons (user_id, code, name, kind, value, min_total, max_discount, expires_at) VALUES (?, 'WELCOME3000', '신규가입 3,000원 할인', 'amount', 3000, 20000, 0, ${exp})`).bind(userId),
    env.DB.prepare(`INSERT OR IGNORE INTO shop_coupons (user_id, code, name, kind, value, min_total, max_discount, expires_at) VALUES (?, 'FIRST10', '첫 구매 10% 할인 (최대 5,000원)', 'percent', 10, 30000, 5000, ${exp})`).bind(userId),
    env.DB.prepare('UPDATE shop_users SET points = points + 1000 WHERE id = ?').bind(userId),
  ];
}
