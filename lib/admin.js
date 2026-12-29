/**
 * 관리자 인증 — 비밀번호는 Pages 시크릿 ADMIN_PASSWORD, 세션은 HMAC 서명 쿠키(12시간).
 * 비밀번호를 바꾸면 기존 세션은 모두 무효.
 */
export const COOKIE = 'shop_adm';
const TTL = 60 * 60 * 12;
const enc = new TextEncoder();

async function key(password) {
  const raw = await crypto.subtle.digest('SHA-256', enc.encode('shop-admin-session:' + password));
  return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function safeEqual(a, b) {
  const [ha, hb] = await Promise.all([a, b].map((s) => crypto.subtle.digest('SHA-256', enc.encode(String(s)))));
  const x = new Uint8Array(ha), y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

export async function createSession(password) {
  const exp = String(Math.floor(Date.now() / 1000) + TTL);
  const sig = await crypto.subtle.sign('HMAC', await key(password), enc.encode(exp));
  return `${COOKIE}=${exp}.${b64url(sig)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${TTL}`;
}

export const clearSession = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

export async function verifySession(request, password) {
  if (!password) return false;
  const m = (request.headers.get('Cookie') || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return false;
  const [exp, sig] = m[1].split('.');
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  try { return await crypto.subtle.verify('HMAC', await key(password), fromB64url(sig), enc.encode(exp)); } catch { return false; }
}
