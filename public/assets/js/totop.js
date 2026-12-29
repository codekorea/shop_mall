/**
 * 맨 위로 버튼 — 불러오기만 하면 오른쪽 아래에 버튼을 만들고, 한 화면 넘게 내려가면 나타남.
 *   <script type="module" src="/assets/js/totop.js"></script>
 * 위치 · 색은 사이트 CSS 에서 변수로: --totop-right, --totop-bottom (모바일 하단 바가 있으면 그 위로),
 * --totop-bg, --totop-fg, --totop-hover (기본: 반투명 검정 · 흰 화살표 · 마우스를 올리면 --brand)
 */
const CSS = `.totop-btn{position:fixed;right:var(--totop-right,20px);bottom:calc(var(--totop-bottom,20px) + env(safe-area-inset-bottom));z-index:65;width:46px;height:46px;border-radius:50%;border:0;display:grid;place-items:center;cursor:pointer;
background:var(--totop-bg,rgba(17,17,17,.78));color:var(--totop-fg,#fff);box-shadow:0 8px 22px rgba(0,0,0,.22);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
opacity:0;visibility:hidden;transform:translateY(12px);transition:opacity .25s,transform .25s,visibility .25s,background .2s}
.totop-btn.is-on{opacity:1;visibility:visible;transform:none}
.totop-btn:hover{background:var(--totop-hover,var(--brand,#111))}
.totop-btn:focus-visible{outline:2px solid var(--totop-hover,var(--brand,#111));outline-offset:3px}
.totop-btn svg{width:20px;height:20px}
@media print{.totop-btn{display:none}}`;

if (!document.querySelector('.totop-btn')) {
  const s = document.createElement('style');
  s.textContent = CSS;
  document.head.prepend(s); // 사이트 style.css 의 변수 · 덮어쓰기가 이기도록 앞에 둠
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'totop-btn';
  btn.setAttribute('aria-label', '맨 위로');
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  document.body.append(btn);
  const sync = () => btn.classList.toggle('is-on', scrollY > innerHeight * 0.8);
  addEventListener('scroll', sync, { passive: true });
  sync();
  btn.addEventListener('click', () => scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
}
