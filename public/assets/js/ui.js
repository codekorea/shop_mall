/**
 * 화면 공통 조각 — 상품 카드, 상품 이미지, 별점, 토스트, 시트(모달)
 */
import { artSVG, mix } from './art.js';
import { state } from './store.js';

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const won = (n) => Math.round(n || 0).toLocaleString('ko-KR');
export const pct = (p) => Math.round((1 - p.sale / p.price) * 100);
export const kstDate = (s) => { if (!s) return ''; const d = new Date(Date.parse(s.replace(' ', 'T') + 'Z') + 9 * 3600e3); return `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${String(d.getUTCDate()).padStart(2, '0')}`; };
export const kstDateTime = (s) => { if (!s) return ''; const d = new Date(Date.parse(s.replace(' ', 'T') + 'Z') + 9 * 3600e3); return `${kstDate(s)} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };

export const ICON = {
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-7-4.4-9.2-8.6C1.3 8.3 3.1 5 6.4 5c2 0 3.3 1.1 4 2.3h3.2C14.3 6.1 15.6 5 17.6 5c3.3 0 5.1 3.3 3.6 6.4C19 15.6 12 20 12 20z"/></svg>',
  heartFill: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20s-7-4.4-9.2-8.6C1.3 8.3 3.1 5 6.4 5c2 0 3.3 1.1 4 2.3h3.2C14.3 6.1 15.6 5 17.6 5c3.3 0 5.1 3.3 3.6 6.4C19 15.6 12 20 12 20z"/></svg>',
  bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 11 12 4l9 7v9h-6v-6H9v6H3z"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 6l6 8H6z"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 18l6-8H6z"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.8l2.8 5.8 6.4.9-4.6 4.5 1.1 6.3L12 17.3l-5.7 3 1.1-6.3L2.8 9.5l6.4-.9z"/></svg>',
  truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M2 6h11v10H2zM13 9h4l4 4v3h-8z"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8zM19 15l.9 2.6L22.5 18l-2.6.9L19 21.5l-.9-2.6-2.6-.9 2.6-.9z"/></svg>',
  tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 12V3h9l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
};

/** 상품 이미지 — 사진이 있으면 사진, 없으면 고른 색으로 그린 그림 */
export function productImage(p, colorName, { eager = false, idx = 0 } = {}) {
  const c = p.colors.find((x) => x.n === colorName) || p.colors[0];
  if (p.images?.length) {
    const src = p.images[Math.min(idx, p.images.length - 1)];
    return `<img src="${esc(src)}" alt="${esc(p.name)}" loading="${eager ? 'eager' : 'lazy'}" decoding="async">`;
  }
  return artSVG(p.art, c.h, { title: `${p.name} ${c.n}` });
}

export const artBg = (p, colorName) => {
  if (p.images?.length) return '#f1f0ed';
  const c = p.colors.find((x) => x.n === colorName) || p.colors[0];
  return mix(c.h, '#f3f2ef', 0.86);
};

export const stars = (r, size = 12) => `<span class="stars" style="--r:${(r / 5) * 100}%;--s:${size}px" aria-label="별점 ${r}">★★★★★</span>`;

/** 카드에 마우스를 올리면 보이는 두 번째 사진(또는 다른 색) */
function altImage(p) {
  if (p.images?.length > 1) return `<span class="card__alt"><img src="${esc(p.images[1])}" alt="" loading="lazy"></span>`;
  if (!p.images?.length && p.colors.length > 1) return `<span class="card__alt" style="background:${artBg(p, p.colors[1].n)}">${productImage(p, p.colors[1].n)}</span>`;
  return '';
}

/** 상품 카드 */
export function card(p, { rank, reason, big } = {}) {
  if (!p) return '';
  const wished = state.wish.has(p.id);
  const soldOut = p.stock <= 0;
  return `<article class="card${big ? ' card--big' : ''}${soldOut ? ' is-soldout' : ''}">
    <a href="#/p/${p.id}" class="card__img" style="--bg:${artBg(p)}">${productImage(p)}${altImage(p)}
      ${rank ? `<span class="card__rank">${rank}</span>` : ''}
      ${soldOut ? '<span class="card__sold">품절</span>' : ''}
    </a>
    <button class="card__wish${wished ? ' is-on' : ''}" data-wish="${p.id}" aria-label="찜하기" aria-pressed="${wished}">${wished ? ICON.heartFill : ICON.heart}</button>
    <a href="#/p/${p.id}" class="card__body">
      ${reason ? `<span class="card__reason">${reason === '인기' ? '🔥 인기' : `#${esc(reason)} 관심`}</span>` : ''}
      <span class="card__name">${esc(p.name)}</span>
      <span class="card__price"><b class="card__pct">${pct(p)}%</b><b>${won(p.sale)}</b><s>${won(p.price)}</s></span>
      <span class="card__meta">${p.reviews ? `<span class="card__rate">${ICON.star}${p.rating.toFixed(1)} <i>(${p.reviews})</i></span>` : ''}${p.isNew ? '<span class="badge badge--new">NEW</span>' : ''}${p.sale <= 9900 ? '<span class="badge">초특가</span>' : ''}</span>
      <span class="card__dots">${p.colors.slice(0, 5).map((c) => `<i style="background:${c.h}" title="${esc(c.n)}"></i>`).join('')}${p.colors.length > 5 ? `<em>+${p.colors.length - 5}</em>` : ''}</span>
    </a>
  </article>`;
}

export const grid = (items, opts = {}) => `<div class="grid${opts.cls ? ' ' + opts.cls : ''}">${items.map((x, i) => card(x.p || x, { rank: opts.rank ? i + 1 : 0, reason: x.reason })).join('')}</div>`;
export const rail = (items) => `<div class="rail"><div class="rail__track">${items.map((x) => card(x.p || x, { reason: x.reason })).join('')}</div></div>`;

export const empty = (title, sub = '', action = '') => `<div class="empty"><div class="empty__ico">${ICON.bag}</div><b>${title}</b>${sub ? `<p>${sub}</p>` : ''}${action}</div>`;
export const skeleton = (n = 8) => `<div class="grid">${Array.from({ length: n }, () => '<div class="card card--skel"><div class="card__img"></div><div class="skel-line"></div><div class="skel-line short"></div></div>').join('')}</div>`;

let toastTimer;
export function toast(msg, { action, href } = {}) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<a href="${href}">${esc(action)}</a>` : ''}`;
  t.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-on'), 2600);
}

/** 아래에서 올라오는 시트(휴대폰) / 가운데 창(PC) */
export function sheet(html, { title = '', cls = '' } = {}) {
  const d = document.createElement('dialog');
  d.className = `sheet ${cls}`;
  d.innerHTML = `<div class="sheet__head"><b>${esc(title)}</b><button type="button" class="icon-btn" data-close aria-label="닫기">${ICON.close}</button></div><div class="sheet__body">${html}</div>`;
  document.body.append(d);
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  d.addEventListener('close', () => d.remove());
  d.showModal();
  return d;
}

export function confirmBox(msg, { ok = '확인', cancel = '취소' } = {}) {
  return new Promise((res) => {
    const d = sheet(`<p class="confirm__msg">${esc(msg)}</p><div class="btn-row"><button class="btn btn--line" data-close>${cancel}</button><button class="btn btn--dark" data-ok>${ok}</button></div>`, { cls: 'sheet--sm' });
    let v = false;
    d.querySelector('[data-ok]').addEventListener('click', () => { v = true; d.close(); });
    d.addEventListener('close', () => res(v));
  });
}

/** 한글 초성 — 검색창 자동완성에서 "ㅎㄷㅌ" → 후드티 */
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
export const chosung = (s) => [...s].map((ch) => { const c = ch.charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch; }).join('');
export const isChosung = (s) => /^[ㄱ-ㅎ]+$/.test(s);
