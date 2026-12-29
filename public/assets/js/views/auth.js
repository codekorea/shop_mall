import { api, loadMe, errMsg, go } from '../store.js';
import { $, esc, toast } from '../ui.js';

const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/');

export async function demoLogin(next = '/') {
  try {
    await api('/auth/demo', { method: 'POST' });
    await loadMe();
    toast('체험 계정으로 로그인했어요. 쿠폰 2장 + 1,000P 지급!');
    go('#' + safeNext(next));
  } catch (e) { toast(errMsg(e)); }
}

export async function render(view, parts, query) {
  const signup = parts[0] === 'signup';
  const next = safeNext(query.get('next'));
  view.innerHTML = `<div class="wrap page auth">
    <div class="auth__box">
      <h1>${signup ? '회원가입' : '로그인'}</h1>
      <p class="auth__sub">${signup ? '가입하면 <b>3,000원 쿠폰 + 첫 구매 10% 쿠폰 + 1,000P</b>를 드려요.' : '로그인하면 검색 · 관심 상품을 분석한 <b>맞춤 추천</b>을 받아요.'}</p>
      <button class="btn btn--accent btn--block" data-demo>⚡ 체험 계정으로 바로 시작</button>
      <p class="auth__or"><span>또는 이메일로 ${signup ? '가입' : '로그인'}</span></p>
      <form id="authForm" novalidate>
        <label>이메일<input name="email" type="email" required autocomplete="email" maxlength="100" placeholder="example@email.com"></label>
        <label>비밀번호<input name="password" type="password" required autocomplete="${signup ? 'new-password' : 'current-password'}" minlength="8" maxlength="64" placeholder="${signup ? '영문 + 숫자 8자 이상' : ''}"></label>
        ${signup ? `<label>비밀번호 확인<input name="password2" type="password" required autocomplete="new-password" maxlength="64"></label>
        <label>이름<input name="name" required maxlength="30" autocomplete="name"></label>
        <label>휴대폰 <span class="muted">(선택)</span><input name="phone" inputmode="tel" maxlength="13" autocomplete="tel" placeholder="010-0000-0000"></label>
        <div class="agree">
          <label class="check check--all"><input type="checkbox" data-all><span><b>전체 동의</b></span></label>
          <label class="check"><input type="checkbox" name="terms" data-req><span>[필수] 이용약관 동의 <a href="/terms" target="_blank">보기</a></span></label>
          <label class="check"><input type="checkbox" name="privacy" data-req><span>[필수] 개인정보 수집 · 이용 동의 <a href="/privacy" target="_blank">보기</a></span></label>
          <label class="check"><input type="checkbox" name="age" data-req><span>[필수] 만 14세 이상입니다</span></label>
          <label class="check"><input type="checkbox" name="marketing"><span>[선택] 할인 · 이벤트 소식 받기</span></label>
        </div>` : ''}
        <p class="form-err" id="authErr" role="alert"></p>
        <button class="btn btn--dark btn--block">${signup ? '가입하고 쿠폰 받기' : '로그인'}</button>
      </form>
      <p class="auth__switch">${signup ? `이미 회원이신가요? <a href="#/login?next=${encodeURIComponent(next)}">로그인</a>` : `아직 회원이 아니신가요? <a href="#/signup?next=${encodeURIComponent(next)}">회원가입</a>`}</p>
    </div>
  </div>`;

  $('[data-demo]', view).addEventListener('click', () => demoLogin(next));
  const form = $('#authForm', view);
  form.addEventListener('change', (e) => {
    if (e.target.matches('[data-all]')) form.querySelectorAll('.agree input:not([data-all])').forEach((c) => (c.checked = e.target.checked));
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const err = $('#authErr', view);
    err.textContent = '';
    const body = Object.fromEntries(fd);
    if (signup) {
      if (body.password !== body.password2) { err.textContent = '비밀번호가 서로 달라요.'; return; }
      if ([...form.querySelectorAll('[data-req]')].some((c) => !c.checked)) { err.textContent = '필수 항목에 동의해 주세요.'; return; }
      body.agree = true;
      body.marketing = !!body.marketing;
    }
    const btn = form.querySelector('button:last-of-type');
    btn.disabled = true;
    try {
      await api(signup ? '/auth/signup' : '/auth/login', { method: 'POST', body });
      await loadMe();
      toast(signup ? '가입을 축하해요! 쿠폰 2장 + 1,000P 지급' : '로그인했어요.');
      go('#' + next);
    } catch (ex) { err.textContent = errMsg(ex); } finally { btn.disabled = false; }
  });
}
