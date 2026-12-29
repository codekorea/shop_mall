import { handle, json } from '../../lib/http.js';
import { loadCatalog, CATS } from '../../lib/shop.js';

// 전체 상품 요약 — 화면이 한 번 받아 두고 목록 · 카드를 그림 (상품 수가 적은 샘플 규모 기준)
export const onRequestGet = handle(async ({ env }) => {
  const list = await loadCatalog(env);
  const items = list.map(({ description, material, soldOutOptions, active, ...p }) => p);
  return json({ ok: true, cats: CATS, items }, 200, { 'Cache-Control': 'public, max-age=20' });
});
