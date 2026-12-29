/** 공통 응답 · 입력 · 요청 제한 */
export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });

export const fail = (error, status = 400, extra = {}) => json({ ok: false, error, ...extra }, status);

export async function readJson(request, limit = 20000) {
  const text = await request.text();
  if (text.length > limit) throw new HttpError('too_large', 413);
  try { return text ? JSON.parse(text) : {}; } catch { throw new HttpError('bad_json', 400); }
}

export class HttpError extends Error {
  constructor(code, status = 400, extra = {}) { super(code); this.code = code; this.status = status; this.extra = extra; }
}

export const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
export const int = (v, min = 0, max = 1e9) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
};

export const ip = (request) => request.headers.get('CF-Connecting-IP') || '0.0.0.0';

/** 슬라이딩 윈도 요청 제한 — 넘으면 HttpError(429) */
export async function rateLimit(env, key, max, windowSec) {
  const now = Math.floor(Date.now() / 1000);
  const { results } = await env.DB.prepare('SELECT COUNT(*) AS n FROM shop_rate WHERE key = ? AND at > ?').bind(key, now - windowSec).all();
  if ((results[0]?.n || 0) >= max) throw new HttpError('too_many_requests', 429);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO shop_rate (key, at) VALUES (?, ?)').bind(key, now),
    env.DB.prepare('DELETE FROM shop_rate WHERE at < ?').bind(now - 86400),
  ]);
}

/** 핸들러를 감싸서 HttpError 를 JSON 응답으로 */
export const handle = (fn) => async (ctx) => {
  try {
    return await fn(ctx);
  } catch (e) {
    if (e instanceof HttpError) return fail(e.code, e.status, e.extra);
    console.error(e);
    return fail('server_error', 500);
  }
};
