import { handle, json, str, int } from '../../lib/http.js';
import { loadCatalog, search, logEvent, CATS } from '../../lib/shop.js';

// GET /api/search?q=&cat=&tag=&color=&size=&min=&max=&sale=1&sort=rec|best|new|low|high|review|discount&log=1
// 결과 상품 id + 필터 개수 + 연관 태그. 검색창에서 친 검색(log=1)은 회원의 관심 태그 분석에 쓰임.
export const onRequestGet = handle(async ({ request, env, data }) => {
  const p = new URL(request.url).searchParams;
  const params = {
    q: str(p.get('q'), 50), cat: CATS[p.get('cat')] ? p.get('cat') : '', tag: str(p.get('tag'), 20), color: str(p.get('color'), 10), size: str(p.get('size'), 5),
    min: int(p.get('min'), 0, 1e7), max: int(p.get('max'), 0, 1e7), sale: p.get('sale') === '1', sort: str(p.get('sort'), 10),
  };
  const r = search(await loadCatalog(env), params);
  const term = params.q || (params.tag ? params.tag : '');
  if (term && p.get('log') === '1') {
    const uid = data.user?.id ?? null;
    // 관심 태그: 검색어에서 알아들은 태그 → 없으면 결과에 많이 붙은 태그 2개
    const tags = (r.parsed.tags.length ? r.parsed.tags : params.tag ? [params.tag] : r.related.slice(0, 2)).join(',');
    const dup = uid && await env.DB.prepare("SELECT 1 FROM shop_events WHERE user_id = ? AND kind = 'search' AND query = ? AND created_at > datetime('now', '-1 minutes')").bind(uid, term).first();
    if (!dup) await logEvent(env, { user_id: uid, kind: 'search', query: term, tags, results: r.total });
  }
  return json({ ok: true, ids: r.items.map((x) => x.id), total: r.total, relaxed: r.relaxed, parsed: r.parsed, facets: r.facets, related: r.related });
});
