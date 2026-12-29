import { handle, json } from '../../lib/http.js';
import { popularSearches } from '../../lib/shop.js';

// 인기 검색어 (최근 7일, 지난주 대비 순위 변화)
export const onRequestGet = handle(async ({ env }) => json({ ok: true, items: await popularSearches(env) }, 200, { 'Cache-Control': 'public, max-age=60' }));
