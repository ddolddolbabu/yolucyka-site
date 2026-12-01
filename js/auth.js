// Google 로그인 / 로그아웃 / 세션 표시 (화면은 index.html의 #auth 영역)
import { supabase, isConfigured } from './supabase.js';
import './products.js?v=20261201-18';

const $ = (id) => document.getElementById(id);
const loginBtn = $('login'), me = $('me'), logoutBtn = $('logout'), toastEl = $('toast');
let timer;

function toast(msg, ms = 6000) {
  toastEl.textContent = msg;
  toastEl.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => toastEl.classList.remove('on'), ms);
}

// 사용자에게는 이해하기 쉬운 문장만 보여주고, 내부 오류 내용은 콘솔(개발자 도구)에만 남김
function friendlyError(err, fallback = '문제가 생겼어요. 잠시 후 다시 시도해 주세요.') {
  console.error('[auth]', err);
  const code = String(err?.code || err?.error_code || err?.error || err?.name || err?.message || err || '').toLowerCase();
  if (!navigator.onLine || /network|fetch|failed to fetch|timeout/.test(code)) return '인터넷 연결을 확인한 뒤 다시 시도해 주세요.';
  if (/access_denied|cancel/.test(code)) return '로그인이 취소되었어요.';
  if (/over_request_rate_limit|rate/.test(code)) return '시도가 너무 많아요. 잠시 후 다시 시도해 주세요.';
  return fallback;
}

// 인스타/카카오 등 앱 내장 브라우저에서는 구글이 로그인을 막음
const inApp = /Instagram|FBAN|FBAV|KAKAOTALK|NAVER\(inapp|DaumApps|Line\/|; wv\)/i.test(navigator.userAgent);

const initialAvatar = (t) =>
  'data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#8A2BFF"/><text x="20" y="26" font-size="18" font-family="sans-serif" font-weight="700" fill="#fff" text-anchor="middle">${(t || '?').slice(0, 1).toUpperCase().replace(/[<>&]/g, '')}</text></svg>`);

function render(session) {
  const u = session?.user;
  loginBtn.hidden = !!u;
  me.hidden = !u;
  if (!u) return;
  const m = u.user_metadata || {};
  const name = m.full_name || m.name || (u.email || '').split('@')[0];
  $('nm').textContent = name;
  $('em').textContent = u.email || '';
  const av = $('av');
  av.referrerPolicy = 'no-referrer';
  av.src = m.avatar_url || m.picture || initialAvatar(name);
  av.onerror = () => { av.onerror = null; av.src = initialAvatar(name); };
}

export async function signInWithGoogle() {
  if (!isConfigured) {
    console.warn('[auth] js/supabase.js 에 publishable 키가 설정되지 않았습니다.');
    return toast('로그인 기능을 준비 중이에요. 조금만 기다려 주세요.');
  }
  if (inApp) return toast('앱 안의 브라우저에서는 구글 로그인이 막혀 있어요. 오른쪽 위 ⋯ 메뉴에서 "외부 브라우저로 열기"를 눌러주세요.', 9000);
  loginBtn.disabled = true;
  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      // 현재 주소로 돌아오기 (GitHub Pages 프로젝트 주소 포함). 이 주소가 Supabase Redirect URLs에 등록돼 있어야 함
      options: { redirectTo: location.origin + location.pathname },
    });
    if (error) throw error;
    // 성공하면 구글 로그인 화면으로 이동하므로 버튼은 그대로 둠
  } catch (err) {
    loginBtn.disabled = false; // 어떤 오류가 나도 버튼이 잠긴 채로 남지 않게 함
    toast('로그인을 시작하지 못했어요. ' + friendlyError(err, '잠시 후 다시 시도해 주세요.'));
  }
}

export async function signOut() {
  if (!supabase) return;
  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  } catch (err) {
    toast('로그아웃하지 못했어요. ' + friendlyError(err, '잠시 후 다시 시도해 주세요.'));
  }
}

export const getSession = async () => (supabase ? (await supabase.auth.getSession()).data.session : null);
export const getUser = async () => (await getSession())?.user ?? null;

// 구글 로그인 후 돌아왔을 때 오류가 주소에 담겨 오면 안내
(function showReturnedError() {
  const q = new URLSearchParams(location.search + '&' + location.hash.replace(/^#/, ''));
  const d = q.get('error_code') || q.get('error');
  if (d) {
    toast('로그인에 실패했어요. ' + friendlyError({ code: d }, '잠시 후 다시 시도해 주세요.'), 9000);
    history.replaceState(null, '', location.pathname);
  }
})();

loginBtn.addEventListener('click', signInWithGoogle);
logoutBtn.addEventListener('click', signOut);

// 구글 화면에서 "뒤로 가기"로 돌아오면 버튼이 잠겨 있을 수 있어 다시 풀어줌
addEventListener('pageshow', (e) => { if (e.persisted) loginBtn.disabled = false; });

if (supabase) {
  getSession().then(render).catch((err) => console.error('[auth]', err));
  // 주의: 이 콜백 안에서는 supabase 호출(await)을 하지 말고 화면만 갱신
  supabase.auth.onAuthStateChange((_e, session) => render(session));
}
