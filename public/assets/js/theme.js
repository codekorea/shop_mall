/**
 * 다크 테마 전환 — 헤더 아이콘 줄에 해/달 버튼을 붙이고 선택을 localStorage('theme') 에 저장.
 * 저장값이 없으면 기기 설정(prefers-color-scheme)을 따름. 첫 적용은 index.html 의 인라인 스크립트가 함.
 */
const root = document.documentElement;
const meta = document.querySelector('meta[name=theme-color]');
const svg = (cls, d) => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const btn = document.createElement('button');
btn.type = 'button';
btn.className = 'icon-btn theme-btn';
btn.innerHTML = svg('i-moon', '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>')
  + svg('i-sun', '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>');
const apply = (t) => {
  root.dataset.theme = t;
  if (meta) meta.content = t === 'dark' ? '#141312' : '#f7f4ef';
  btn.setAttribute('aria-label', t === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환');
};
// 상단 안내 띠: 열 때마다 애니메이션 4종(기본/ease/slide/fade) 중 랜덤
const ticker = document.querySelector('.ticker');
if (ticker) {
  const kinds = ['', 'ticker--ease', 'ticker--slide', 'ticker--fade'];
  const k = kinds[Math.floor(Math.random() * kinds.length)];
  if (k) ticker.classList.add(k);
}
document.querySelector('.hd__icons').prepend(btn);
apply(root.dataset.theme === 'dark' ? 'dark' : 'light');
btn.addEventListener('click', () => {
  const t = root.dataset.theme === 'dark' ? 'light' : 'dark';
  apply(t);
  try { localStorage.setItem('theme', t); } catch {}
});
