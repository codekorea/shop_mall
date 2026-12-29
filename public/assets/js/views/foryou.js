import { api, state, product } from '../store.js';
import { $, esc, ICON, grid, skeleton } from '../ui.js';

// 추천 — 관심 태그(점수 막대) + 태그별 상품 + 추천 상품 전체
export async function render(view, parts, query, gone) {
  view.innerHTML = `<div class="wrap page foryou"><h1 class="page__title">${ICON.spark} 추천</h1><div id="fy">${skeleton(8)}</div></div>`;
  const r = await api('/reco');
  if (gone()) return;
  const items = r.products.map((x) => ({ p: product(x.id), reason: x.reason })).filter((x) => x.p);
  let html = '';
  if (r.personalized) {
    const max = r.tags[0].score;
    html += `<section class="fy-tags"><p class="fy-tags__lbl">${esc(state.me.name)}님의 최근 검색 · 관심 상품을 분석한 <b>추천 태그</b></p>
      <div class="fy-tags__list">${r.tags.slice(0, 8).map((t) => `<a href="#/search?tag=${encodeURIComponent(t.tag)}" class="fy-tag"><b>#${esc(t.tag)}</b><i style="width:${Math.max(10, (t.score / max) * 100)}%"></i></a>`).join('')}</div>
      ${r.related.length ? `<p class="fy-tags__lbl">함께 보면 좋은 태그</p><div class="chips">${r.related.map((t) => `<a class="chip" href="#/search?tag=${encodeURIComponent(t)}">#${esc(t)}</a>`).join('')}</div>` : ''}
      <a class="link" href="#/my/interest">분석 자세히 보기 ${ICON.chev}</a></section>`;
    // 상위 태그 2개는 따로 묶어서
    for (const t of r.tags.slice(0, 2)) {
      const list = state.catalog.filter((p) => p.tags.includes(t.tag)).sort((a, b) => b.sold - a.sold).slice(0, 4);
      html += `<section class="sec"><div class="sec__head"><h2>#${esc(t.tag)} 관심이 있다면</h2><a class="sec__more" href="#/search?tag=${encodeURIComponent(t.tag)}">더보기 ${ICON.chev}</a></div>${grid(list)}</section>`;
    }
    html += `<section class="sec"><div class="sec__head"><h2>맞춤 추천 상품</h2></div>${grid(items)}</section>`;
  } else {
    html += `<div class="reco-cta"><div><span class="reco-cta__ico">${ICON.spark}</span><h2>${state.me ? '검색할수록 추천이 정확해져요' : '로그인하고 맞춤 추천 받기'}</h2>
      <p>검색어 · 본 상품 · 찜 · 장바구니 · 구매를 분석해서 관심 태그를 찾고, 그 태그의 상품을 골라 드려요.</p>
      ${state.me ? '' : '<div class="btn-row"><a class="btn btn--dark" href="#/login?next=/foryou">로그인</a><button class="btn btn--accent" data-demo>체험 계정으로 바로 보기</button></div>'}
      <div class="chips">${r.trendTags.map((t) => `<a class="chip chip--tag" href="#/search?tag=${encodeURIComponent(t)}">#${esc(t)}</a>`).join('')}</div></div></div>
      <section class="sec"><div class="sec__head"><h2>지금 많이 사는 상품</h2></div>${grid(items)}</section>`;
  }
  $('#fy', view).innerHTML = html;
  $('[data-demo]', view)?.addEventListener('click', async () => { const { demoLogin } = await import('./auth.js'); demoLogin('/foryou'); });
}
