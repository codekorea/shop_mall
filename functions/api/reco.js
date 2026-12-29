import { handle, json } from '../../lib/http.js';
import { loadCatalog, recommend } from '../../lib/shop.js';

// 추천 — 회원: 관심 태그 · 추천 상품(이유 태그) · 이런 태그는 어때요? / 비회원: 인기 상품 · 많이 찾는 태그. 둘 다 인기 검색어.
export const onRequestGet = handle(async ({ env, data }) => json({ ok: true, ...(await recommend(env, data.user, await loadCatalog(env))) }));
