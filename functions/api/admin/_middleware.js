import { verifySession } from '../../../lib/admin.js';
import { json } from '../../../lib/http.js';

// /api/admin/* — 로그인 API 를 빼고 모두 관리자 세션 필요
export async function onRequest({ request, env, next }) {
  if (new URL(request.url).pathname === '/api/admin/login') return next();
  if (!env.ADMIN_PASSWORD) return json({ ok: false, error: 'admin_not_configured' }, 503);
  if (!(await verifySession(request, env.ADMIN_PASSWORD))) return json({ ok: false, error: 'unauthorized' }, 401);
  return next();
}
