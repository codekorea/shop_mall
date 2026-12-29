/**
 * 쇼핑몰 관리자 — 대시보드(매출 · 검색 분석), 주문 처리(송장 · 상태 · 환불), 상품(가격 · 재고 · 판매 여부), 회원
 */
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const won = (n) => Math.round(n || 0).toLocaleString('ko-KR');
const kst = (s) => { if (!s) return ''; const d = new Date(Date.parse(s.replace(' ', 'T') + 'Z') + 9 * 3600e3); return d.toISOString().slice(5, 16).replace('T', ' '); };
const app = $('#app');
const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 2000); };

async function api(path, method = 'GET', body) {
  const r = await fetch('/api/admin' + path, { method, headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
  const d = await r.json().catch(() => ({ ok: false, error: 'server_error' }));
  if (r.status === 401) { login(); throw new Error('unauthorized'); }
  if (!d.ok) throw new Error(d.message || d.error);
  return d;
}

function login(msg = '') {
  app.innerHTML = `<form class="login" id="lf"><h1>HERKS FIT 관리자</h1><input type="password" name="pw" placeholder="관리자 비밀번호" style="width:100%" autofocus><p class="warn">${esc(msg)}</p><button class="btn btn--dark" style="width:100%">로그인</button><p class="hint">비밀번호는 Cloudflare Pages 시크릿 ADMIN_PASSWORD 입니다.</p></form>`;
  $('#lf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: e.target.pw.value }) });
    const d = await r.json().catch(() => ({}));
    if (d.ok) shell('dash'); else login(d.error === 'admin_not_configured' ? 'ADMIN_PASSWORD 시크릿이 설정되지 않았어요.' : '비밀번호가 맞지 않아요.');
  });
}

const TABS = { dash: '대시보드', orders: '주문', products: '상품 · 재고', members: '회원' };
function shell(tab) {
  app.innerHTML = `<header><b>HERKS FIT</b><nav>${Object.entries(TABS).map(([k, v]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${v}</button>`).join('')}</nav>
    <div class="sp"><a href="/" target="_blank">쇼핑몰 보기 ↗</a><a href="#" id="logout">로그아웃</a></div></header><main id="main">불러오는 중…</main>`;
  app.querySelector('nav').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) shell(b.dataset.tab); });
  $('#logout').addEventListener('click', async (e) => { e.preventDefault(); await fetch('/api/admin/login', { method: 'DELETE' }); login(); });
  ({ dash, orders, products, members })[tab]().catch((e) => { if (e.message !== 'unauthorized') $('#main').innerHTML = `<p class="warn">${esc(e.message)}</p>`; });
}

async function dash() {
  const d = await api('/dashboard');
  const max = Math.max(1, ...d.daily.map((x) => x.s));
  const days = Array.from({ length: 14 }, (_, i) => new Date(Date.now() + 9 * 3600e3 - (13 - i) * 864e5).toISOString().slice(0, 10));
  const tmax = Math.max(1, ...d.tags.map((t) => t[1]));
  $('#main').innerHTML = `<div class="cards">
      <div class="card"><small>오늘 매출</small><b>${won(d.today.s)}원</b><small>${d.today.n}건</small></div>
      <div class="card"><small>최근 7일 매출</small><b>${won(d.week.s)}원</b><small>${d.week.n}건</small></div>
      <div class="card"><small>처리할 주문</small><b>${(d.byStatus.paid || 0) + (d.byStatus.preparing || 0)}건</b><small>결제완료 ${d.byStatus.paid || 0} · 준비중 ${d.byStatus.preparing || 0}</small></div>
      <div class="card"><small>반품 신청</small><b class="${d.byStatus.return_req ? 'warn' : ''}">${d.byStatus.return_req || 0}건</b><small>배송중 ${d.byStatus.shipping || 0}</small></div>
      <div class="card"><small>회원</small><b>${d.members.n}명</b><small>최근 7일 +${d.members.w || 0} (체험 계정 제외)</small></div>
    </div>
    <div class="panel"><h2>최근 14일 매출</h2><div class="chart">${days.map((day) => { const x = d.daily.find((r) => r.d === day); return `<div title="${day} ${won(x?.s)}원 ${x?.n || 0}건"><i style="height:${((x?.s || 0) / max) * 100}%"></i>${day.slice(8)}</div>`; }).join('')}</div></div>
    <div class="cols">
      <div class="panel"><h2>인기 검색어 <small>최근 30일</small></h2><table><tr><th>#</th><th>검색어</th><th>횟수</th><th>회원 수</th></tr>${d.keywords.map((k, i) => `<tr><td>${i + 1}</td><td>${esc(k.q)}</td><td>${k.n}</td><td>${k.users}</td></tr>`).join('')}</table></div>
      <div class="panel"><h2>회원 관심 태그 <small>검색어에서 뽑은 태그</small></h2>${d.tags.map(([t, n]) => `<div class="bar"><span>#${esc(t)}</span><i><em style="width:${(n / tmax) * 100}%"></em></i><span>${n}</span></div>`).join('') || '<p class="muted">아직 없어요.</p>'}</div>
      <div class="panel"><h2>결과 없는 검색어 <small>상품 · 태그 보강 후보</small></h2>${d.zero.length ? `<table>${d.zero.map((k) => `<tr><td>${esc(k.q)}</td><td>${k.n}회</td></tr>`).join('')}</table>` : '<p class="muted">없어요 👍</p>'}</div>
      <div class="panel"><h2>품절 임박 <small>옵션 재고 3개 이하</small></h2><table>${d.low.map((s) => `<tr><td>${esc(s.name)}</td><td>${esc(s.color)} / ${esc(s.size)}</td><td class="${s.qty ? '' : 'warn'}">${s.qty}개</td></tr>`).join('')}</table></div>
    </div>`;
}

async function orders(filter = { status: '', q: '' }) {
  const d = await api(`/orders?status=${filter.status}&q=${encodeURIComponent(filter.q)}`);
  const NEXT = { paid: 'preparing', preparing: 'shipping', shipping: 'delivered', delivered: 'confirmed' };
  $('#main').innerHTML = `<div class="panel">
    <form class="tools" id="of"><select name="status"><option value="">전체 상태</option>${Object.entries(d.statuses).filter(([k]) => k !== 'pending').map(([k, v]) => `<option value="${k}" ${filter.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <input name="q" placeholder="주문번호 · 받는 분 · 연락처 · 상품" value="${esc(filter.q)}"><button class="btn btn--dark">검색</button><span class="muted" style="align-self:center">${d.items.length}건</span></form>
    <table><tr><th>주문</th><th>상품</th><th>받는 분</th><th>결제</th><th>상태</th><th>처리</th></tr>
    ${d.items.map((o) => `<tr data-code="${esc(o.code)}">
      <td><b>${esc(o.code)}</b><br><span class="muted">${kst(o.created_at)}</span><br><span class="muted">${esc(o.email || '')}</span></td>
      <td class="items">${o.items.map((i) => `${esc(i.name)} <span class="muted">${esc(i.color)}/${esc(i.size)}</span> ×${i.qty}`).join('<br>')}</td>
      <td>${esc(o.name)}<br><span class="muted">${esc(o.phone)}</span><br><span class="items">(${esc(o.zip)}) ${esc(o.addr1)} ${esc(o.addr2)}</span>${o.memo ? `<br><span class="items">📝 ${esc(o.memo)}</span>` : ''}</td>
      <td><b>${won(o.total)}원</b><br><span class="muted">${esc(o.pay_method)}</span>${o.discount ? `<br><span class="muted">쿠폰 -${won(o.discount)}</span>` : ''}${o.points_used ? `<br><span class="muted">적립금 -${won(o.points_used)}</span>` : ''}</td>
      <td><span class="st st-${o.status}">${d.statuses[o.status]}</span>${o.cancel_reason ? `<br><span class="items">${esc(o.cancel_reason)}</span>` : ''}</td>
      <td>${['canceled', 'returned', 'confirmed'].includes(o.status) ? '' : `<div class="ship">
        ${['preparing', 'shipping', 'paid'].includes(o.status) ? `<select name="courier">${d.couriers.map((c) => `<option ${o.courier === c ? 'selected' : ''}>${c}</option>`).join('')}</select><input name="invoice" placeholder="송장번호" value="${esc(o.invoice)}">` : ''}
        ${NEXT[o.status] ? `<button class="btn btn--sm btn--dark" data-next="${NEXT[o.status]}">${d.statuses[NEXT[o.status]]}(으)로</button>` : ''}
        ${o.status === 'return_req' ? '<button class="btn btn--sm btn--dark" data-next="returned">반품 승인 · 환불</button>' : ''}
        ${['paid', 'preparing', 'waiting'].includes(o.status) ? '<button class="btn btn--sm" data-next="canceled">취소 · 환불</button>' : ''}</div>`}</td></tr>`).join('')}</table>
    <p class="hint">배송중으로 바꾸려면 택배사와 송장번호가 필요해요. 취소 · 반품 승인 시 결제가 취소(토스 실결제는 자동 환불)되고 재고 · 쿠폰 · 적립금이 돌아가요.</p></div>`;
  $('#of').addEventListener('submit', (e) => { e.preventDefault(); orders({ status: e.target.status.value, q: e.target.q.value }); });
  $('#main').onclick = async (e) => {
    const b = e.target.closest('[data-next]');
    if (!b) return;
    const tr = b.closest('tr');
    const status = b.dataset.next;
    if (['canceled', 'returned'].includes(status) && !confirm('환불 처리할까요? 되돌릴 수 없어요.')) return;
    try {
      await api(`/orders/${tr.dataset.code}`, 'PATCH', { status, courier: tr.querySelector('[name=courier]')?.value, invoice: tr.querySelector('[name=invoice]')?.value });
      toast('처리했어요.');
      orders(filter);
    } catch (err) { toast(err.message === 'invoice_required' ? '택배사와 송장번호를 입력해 주세요.' : err.message); }
  };
}

async function products() {
  const d = await api('/products');
  const CATS = { outer: '아우터', top: '상의', knit: '니트·가디건', bottom: '바지', skirt: '원피스·스커트', training: '트레이닝' };
  $('#main').innerHTML = `<div class="panel"><h2>상품 ${d.items.length}개 <small>가격 · 태그 · 재고를 고치고 저장</small></h2>
    <table><tr><th>상품</th><th>정가 / 판매가</th><th>태그 (검색 · 추천에 씀)</th><th>옵션별 재고</th><th>판매</th><th></th></tr>
    ${d.items.map((p) => `<tr data-id="${p.id}" class="${p.active ? '' : 'off'}">
      <td><b>${esc(p.name)}</b><br><span class="muted">${CATS[p.cat]} · 판매 ${won(p.sold)} · ★${p.rating} (${p.reviews})</span></td>
      <td><input name="price" type="number" value="${p.price}" style="width:90px"><br><input name="sale" type="number" value="${p.sale}" style="width:90px;margin-top:4px"></td>
      <td><input name="tags" value="${esc(p.tags.join(', '))}" style="width:220px"></td>
      <td><div class="stock">${p.options.map((o) => `<label>${esc(o.color)}/${esc(o.size)}<input type="number" min="0" data-c="${esc(o.color)}" data-s="${esc(o.size)}" value="${o.qty}" class="${o.qty ? '' : 'zero'}"></label>`).join('')}</div></td>
      <td><input type="checkbox" name="active" ${p.active ? 'checked' : ''}></td>
      <td><button class="btn btn--sm btn--dark" data-save>저장</button></td></tr>`).join('')}</table></div>`;
  $('#main').onclick = async (e) => {
    const b = e.target.closest('[data-save]');
    if (!b) return;
    const tr = b.closest('tr');
    try {
      await api(`/products/${tr.dataset.id}`, 'PATCH', {
        price: Number(tr.querySelector('[name=price]').value), sale: Number(tr.querySelector('[name=sale]').value), tags: tr.querySelector('[name=tags]').value,
        active: tr.querySelector('[name=active]').checked, stock: [...tr.querySelectorAll('[data-c]')].map((i) => ({ color: i.dataset.c, size: i.dataset.s, qty: Number(i.value) })),
      });
      tr.classList.toggle('off', !tr.querySelector('[name=active]').checked);
      toast('저장했어요.');
    } catch (err) { toast(err.message === 'sale_over_price' ? '판매가가 정가보다 비싸요.' : err.message); }
  };
}

async function members(q = '', demo = false) {
  const d = await api(`/members?q=${encodeURIComponent(q)}&demo=${demo ? 1 : ''}`);
  $('#main').innerHTML = `<div class="panel"><form class="tools" id="mf"><input name="q" placeholder="이메일 · 이름" value="${esc(q)}"><label style="display:flex;gap:4px;align-items:center"><input type="checkbox" name="demo" ${demo ? 'checked' : ''} style="height:auto">체험 계정 포함</label><button class="btn btn--dark">검색</button></form>
    <table><tr><th>회원</th><th>가입</th><th>주문</th><th>구매 금액</th><th>적립금</th><th>최근 검색어</th></tr>
    ${d.items.map((u) => `<tr><td><b>${esc(u.name)}</b>${u.is_demo ? ' <span class="st">체험</span>' : ''}<br><span class="muted">${esc(u.email)}</span></td><td>${kst(u.created_at)}</td><td>${u.orders}</td><td>${won(u.spent)}원</td><td>${won(u.points)}</td><td class="items">${esc(u.searches || '')}</td></tr>`).join('')}</table></div>`;
  $('#mf').addEventListener('submit', (e) => { e.preventDefault(); members(e.target.q.value, e.target.demo.checked); });
}

fetch('/api/admin/dashboard').then((r) => (r.ok ? shell('dash') : login()));
