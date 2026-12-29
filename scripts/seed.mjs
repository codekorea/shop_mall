// 샘플 상품 · 재고 · 후기 · 인기 검색어 기록 → migrations/0002_seed.sql
//   node scripts/seed.mjs
import { writeFileSync, existsSync } from 'node:fs';
import { COLORS, PRODUCTS } from '../lib/catalog.js';

let s = 20261229;
const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const pick = (a) => a[Math.floor(r() * a.length)];
const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
const photos = existsSync(new URL('./photos.json', import.meta.url))
  ? (await import('./photos.json', { with: { type: 'json' } })).default : {};

const out = ['-- scripts/seed.mjs 로 만든 파일 — 직접 고치지 말고 lib/catalog.js 를 고친 뒤 다시 만드세요', 'DELETE FROM shop_stock;', 'DELETE FROM shop_reviews WHERE user_id IS NULL;', 'DELETE FROM shop_products;'];
const NAMES = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오', '서', '신', '권', '황'];
const GOOD = [
  '가격 대비 퀄리티 너무 좋아요! 다른 색도 살게요.', '생각보다 두께감 있고 핏이 예뻐요.', '배송 빠르고 포장도 깔끔했어요.',
  '사진이랑 색감 똑같아요. 데일리로 잘 입을 것 같아요.', '이 가격에 이 정도면 대만족입니다 👍', '세탁 후에도 늘어나지 않아서 좋아요.',
  '친구가 어디서 샀냐고 물어봤어요ㅎㅎ', '재구매했어요. 기본템으로 최고!', '부드럽고 편해요. 집에서도 밖에서도 입어요.',
  '오버핏이라 한 치수 작게 사도 될 것 같아요.', '색이 너무 예뻐요. 피부톤이 밝아 보여요.', '마감이 깔끔하고 실밥도 없어요.',
];
const SOSO = ['가격 생각하면 괜찮아요. 살짝 얇은 편이에요.', '핏은 예쁜데 기장이 조금 길어요.', '배송이 하루 늦었지만 옷은 만족해요.'];
const FIT = ['정사이즈', '정사이즈', '정사이즈', '커요', '작아요'];

PRODUCTS.forEach(([name, cat, price, sale, colors, sizes, tags, art, material, desc], i) => {
  const id = i + 1;
  const cs = colors.split(',').map((n) => ({ n, h: COLORS[n] }));
  const ss = sizes.split(',');
  const isNew = i % 5 === 2 || [1, 9, 27, 47, 51].includes(i);
  const days = isNew ? Math.floor(r() * 12) : 20 + Math.floor(r() * 120);
  const sold = Math.floor((r() ** 2) * 2400) + (tags.includes('기본템') || name.includes('후드티') ? 1500 : 60);
  out.push(`INSERT INTO shop_products (id,name,cat,price,sale,colors,sizes,tags,art,images,material,description,sold,created_at) VALUES (${id},${q(name)},${q(cat)},${price},${sale},${q(JSON.stringify(cs))},${q(JSON.stringify(ss))},${q(tags)},${q(JSON.stringify({ ...art, seed: id }))},${q(JSON.stringify(photos[id] || []))},${q(material)},${q(desc)},${sold},datetime('now','-${days} days'));`);
  for (const c of cs) for (const z of ss) {
    const qty = r() < 0.08 ? 0 : r() < 0.15 ? 1 + Math.floor(r() * 3) : 10 + Math.floor(r() * 60);
    out.push(`INSERT INTO shop_stock VALUES (${id},${q(c.n)},${q(z)},${qty});`);
  }
  const n = 2 + Math.floor(r() * 8);
  for (let k = 0; k < n; k++) {
    const rating = r() < 0.12 ? 3 + Math.floor(r() * 2) : 5 - (r() < 0.25 ? 1 : 0);
    const body = rating <= 3 ? pick(SOSO) : pick(GOOD);
    const author = `${pick(NAMES)}**`;
    out.push(`INSERT INTO shop_reviews (product_id,author,rating,fit,option_text,body,created_at) VALUES (${id},${q(author)},${rating},${q(pick(FIT))},${q(`${pick(cs).n} / ${pick(ss)}`)},${q(body)},datetime('now','-${Math.floor(r() * 60)} days','-${Math.floor(r() * 1440)} minutes'));`);
  }
});

// 인기 검색어가 처음부터 비어 있지 않도록 익명 검색 기록 몇 개 (지난 2주)
const TERMS = [['후드티', 'hoodie'], ['패딩', ''], ['니트', ''], ['와이드 데님', ''], ['맨투맨', ''], ['슬랙스', ''], ['가디건', ''], ['롱패딩', ''], ['기모', ''], ['원피스', ''], ['코트', ''], ['조거팬츠', ''], ['터틀넥', ''], ['반팔티', '']];
out.push("DELETE FROM shop_events WHERE user_id IS NULL AND kind = 'search';");
TERMS.forEach(([t], idx) => {
  const times = Math.max(2, Math.round(30 / (idx + 1)) + Math.floor(r() * 6));
  for (let k = 0; k < times; k++) out.push(`INSERT INTO shop_events (user_id,kind,query,tags,results,created_at) VALUES (NULL,'search',${q(t)},'',5,datetime('now','-${Math.floor(r() * 14 * 1440)} minutes'));`);
});

writeFileSync(new URL('../migrations/0002_seed.sql', import.meta.url), out.join('\n') + '\n');
console.log(`products ${PRODUCTS.length}, lines ${out.length}`);
