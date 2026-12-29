import { currentUser } from '../../lib/auth.js';
import { json } from '../../lib/http.js';

// /api/* — 로그인 회원을 context.data.user 에 넣고, 변경 요청은 같은 출처 + JSON 만 허용 (CSRF 방지)
export async function onRequest({ request, env, data, next }) {
  if (!['GET', 'HEAD'].includes(request.method)) {
    const origin = request.headers.get('Origin');
    if (origin && origin !== new URL(request.url).origin) return json({ ok: false, error: 'bad_origin' }, 403);
    if (!(request.headers.get('Content-Type') || '').includes('application/json')) return json({ ok: false, error: 'json_required' }, 415);
  }
  data.user = await currentUser(env, request);
  return next();
}
