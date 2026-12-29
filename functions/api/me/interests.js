import { handle, json } from '../../../lib/http.js';
import { requireUser } from '../../../lib/auth.js';
import { loadCatalog, interestProfile } from '../../../lib/shop.js';

// 내 관심 태그 분석 (마이페이지) — 태그별 점수와 근거(검색 · 조회 · 장바구니 · 찜 · 구매 횟수)
export const onRequestGet = handle(async ({ env, data }) => {
  const u = requireUser(data);
  const prof = await interestProfile(env, u.id, await loadCatalog(env));
  return json({ ok: true, tags: prof.tags.slice(0, 15), events: prof.events });
});

// 분석 기록 초기화 — 검색 · 조회 기록 삭제 (주문 · 장바구니는 그대로)
export const onRequestDelete = handle(async ({ env, data }) => {
  const u = requireUser(data);
  await env.DB.prepare("DELETE FROM shop_events WHERE user_id = ? AND kind IN ('search','view','cart','wish')").bind(u.id).run();
  return json({ ok: true });
});
