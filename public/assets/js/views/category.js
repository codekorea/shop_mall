import { state } from '../store.js';
import { esc, ICON, productImage, artBg } from '../ui.js';

// 카테고리 전체 (휴대폰 하단 탭 · 헤더 메뉴 버튼)
export async function render(view) {
  const best = [...state.catalog].sort((a, b) => b.sold - a.sold);
  const tagsOf = (cat) => {
    const m = {};
    for (const p of state.catalog) if (p.cat === cat) for (const t of p.tags) m[t] = (m[t] || 0) + 1;
    return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([t]) => t);
  };
  view.innerHTML = `<div class="wrap page catpage">
    <h1 class="page__title">카테고리</h1>
    <div class="catpage__grid">${Object.entries(state.cats).map(([k, v]) => {
      const rep = best.find((p) => p.cat === k);
      return `<section class="catcard"><a class="catcard__head" href="#/c/${k}"><span class="catcard__img" style="--bg:${artBg(rep)}">${productImage(rep)}</span><b>${esc(v)}</b><span class="muted">${state.catalog.filter((p) => p.cat === k).length}개</span>${ICON.chev}</a>
        <div class="chips">${tagsOf(k).map((t) => `<a class="chip" href="#/search?cat=${k}&tag=${encodeURIComponent(t)}">#${esc(t)}</a>`).join('')}</div></section>`;
    }).join('')}</div>
    <div class="catpage__more"><a href="#/best" class="btn btn--line">BEST</a><a href="#/new" class="btn btn--line">NEW</a><a href="#/sale" class="btn btn--line">SALE</a></div>
  </div>`;
}
