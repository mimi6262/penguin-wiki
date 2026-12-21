import { guideIllustration, illustration } from './illustrations.js';
import { cachedMenu, loadMenu, navOrder } from './menu.js';
// 공통 UI: 헤더/푸터 렌더링, 토스트, 헬퍼
// Firebase에 의존하지 않으므로 네트워크가 막혀도 뼈대는 그려집니다.

export const ROOT = window.PW_ROOT || './';

export const SITE = {
  name: '펭귄서버',
  // 값이 비어 있으면 화면에 [ ] 자리표시자가 보입니다. 관리 화면 > 사이트 설정에서 채워집니다.
  business: { company: '', owner: '', regNo: '' },
};

export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// 편집자가 넣는 주소 · 색 · 그림 값 검사 (가이드 계정으로 운영자 화면에 코드를 심지 못하게)
// 주소: http(s) 또는 사이트 안 주소만. javascript: 같은 다른 형식은 빈 값. 브라우저와 같은 방식(URL)으로 읽어서 판단
export function safeUrl(u) {
  const s = String(u ?? '').trim();
  if (!s) return '';
  try { return ['http:', 'https:'].includes(new URL(s, location.href).protocol) ? s : ''; } catch { return ''; }
}
// 색: #RGB · #RRGGBB(투명도 포함)만, 아니면 기본 회색
export function safeColor(c, fallback = '#5F5E5A') {
  return /^#[0-9a-f]{3,8}$/i.test(String(c ?? '')) ? c : fallback;
}
// 그림 data URL: 관리 화면이 만드는 png · webp · gif · jpeg base64 만
export function safeImageData(d) {
  return /^data:image\/(png|webp|gif|jpeg);base64,[A-Za-z0-9+/=]+$/.test(String(d ?? '')) ? d : '';
}

export function fmtDate(ts, withTime = false) {
  if (!ts) return '';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  const p = (n) => String(n).padStart(2, '0');
  const base = `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`;
  return withTime ? `${base} ${p(d.getHours())}:${p(d.getMinutes())}` : base;
}

export function param(name) {
  return new URLSearchParams(location.search).get(name);
}

const ICONS = {
  search: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  gear: '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>',
  logout: '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 17l5-5-5-5"/><path d="M15 12H3"/><path d="M12 3h7v18h-7"/></svg>',
  close: '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};
export { ICONS };

// ---------- 상단 메뉴 (2026-12 정리) ----------
// 로고 · 메뉴 한 줄 · 오른쪽 도구(검색 · 디스코드 · 라이트/다크 · 이름표). 홈은 왼쪽 위 로고로 갑니다.
// 땃쥐처럼 「서버 가이드」(규칙 · 접속 방법 · 명령어 …)와 「컨텐츠」(대분류) 두 펼침 — 둘 다 관리 → 상단 메뉴에서 정함(menu.js)
// 서버 가이드 글자는 첫 항목으로, 컨텐츠 글자는 컨텐츠 첫 화면으로 갑니다. 항목이 없으면 서버 가이드는 숨고 컨텐츠는 펼침 없이.
const NAV = [
  { key: 'help', label: '서버 가이드', icon: 'law', sub: 'guide' },
  { key: 'guide', label: '컨텐츠', href: 'guide.html', icon: 'adventure', sub: 'groups' },
  { key: 'patch', label: '패치노트', href: 'patch.html', icon: 'book' },
  { key: 'prices', label: '시세', href: 'prices.html', icon: 'market' },
  { key: 'events', label: '이벤트', href: 'events.html', icon: 'star' },
];
const isExt = (h) => /^https?:/i.test(h);
const menuHref = (h) => (isExt(h) ? h : ROOT + h);
const extAttr = (h) => (isExt(h) ? ' target="_blank" rel="noopener"' : '');
const DISCORD = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M20.32 4.37a19.8 19.8 0 0 0-4.89-1.52.07.07 0 0 0-.08.04c-.21.38-.44.87-.61 1.25a18.27 18.27 0 0 0-5.49 0 12.6 12.6 0 0 0-.62-1.25.08.08 0 0 0-.08-.04 19.74 19.74 0 0 0-4.88 1.52.07.07 0 0 0-.03.03C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .09-.03c.46-.63.87-1.3 1.22-1.99a.08.08 0 0 0-.04-.11 13.1 13.1 0 0 1-1.87-.89.08.08 0 0 1-.01-.13l.37-.29a.07.07 0 0 1 .08-.01c3.93 1.79 8.18 1.79 12.06 0a.07.07 0 0 1 .08.01l.37.29a.08.08 0 0 1-.01.13c-.6.35-1.22.64-1.87.89a.08.08 0 0 0-.04.11c.36.7.77 1.36 1.22 1.99a.08.08 0 0 0 .09.03 19.84 19.84 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.5-5.18-.84-9.67-3.55-13.66a.06.06 0 0 0-.03-.03ZM8.02 15.33c-1.18 0-2.16-1.09-2.16-2.42s.96-2.42 2.16-2.42c1.21 0 2.18 1.1 2.16 2.42 0 1.33-.96 2.42-2.16 2.42Zm7.97 0c-1.18 0-2.16-1.09-2.16-2.42s.96-2.42 2.16-2.42c1.21 0 2.18 1.1 2.16 2.42 0 1.33-.95 2.42-2.16 2.42Z"/></svg>';
const SUN = '<svg class="i-sun" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/></svg>';
const MOON = '<svg class="i-moon" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z"/></svg>';
const CHEV_DOWN = '<svg class="tb-chev" aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
export { DISCORD };

// 머리글은 모든 페이지가 같아서 브라우저에 기억해 둡니다. 다음 페이지에서는 header-cache.js 가 화면을 그리기 전에 이걸 바로 넣어
// 메뉴가 사라졌다 나타나지 않게 하고, renderHeader 는 모양이 같으면 다시 그리지 않고 켜진 메뉴만 맞춥니다
const HEADER_KEY = 'pw_header:' + ROOT;

// ---------- 라이트 / 다크 ----------
// 고른 값은 브라우저에 기억(pw_theme). 고른 적이 없으면 기기 설정을 따릅니다.
// 페이지 맨 위(<head>)의 짧은 스크립트가 그리기 전에 먼저 정해 두므로 깜빡이지 않습니다.
const THEME_KEY = 'pw_theme';
export function currentTheme() { return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'; }
function labelTheme() {
  const t = currentTheme();
  $$('[data-action="theme"]').forEach((b) => b.setAttribute('aria-label', t === 'dark' ? '라이트 모드로 바꾸기' : '다크 모드로 바꾸기'));
}
export function setTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem(THEME_KEY, t); } catch {}
  labelTheme();
}
try {
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    let picked = null;
    try { picked = localStorage.getItem(THEME_KEY); } catch {}
    if (!picked) { document.documentElement.dataset.theme = e.matches ? 'dark' : 'light'; labelTheme(); }
  });
} catch {}

// 마인보드 추천: 사이트 설정에 한 번도 저장하지 않았으면 이 주소 (설정에서 비우면 숨김)
export const MINEBOARD_URL = 'https://www.mineboard.kr/ko/explore/servers/penguins-kr/vote';
export const mineboardUrl = (s) => (s?.mineboardUrl === undefined || s?.mineboardUrl === null ? MINEBOARD_URL : safeUrl(s.mineboardUrl));
// 사이트 설정의 링크 (디스코드 · 마인리스트 · 마인보드 · 문의센터 · 접속 방법) — 머리글 · 바닥글이 바로 그리도록 기억
const LINKS_KEY = 'pw_links';
function cachedLinks() {
  try { return JSON.parse(localStorage.getItem(LINKS_KEY) || 'null') || {}; } catch { return {}; }
}
function rememberLinks(s) {
  const l = { discordUrl: safeUrl(s?.discordUrl), minelistUrl: safeUrl(s?.minelistUrl), mineboardUrl: mineboardUrl(s), inquiryUrl: safeUrl(s?.inquiryUrl), howToSlug: String(s?.howToSlug || '') };
  try { localStorage.setItem(LINKS_KEY, JSON.stringify(l)); } catch {}
  return l;
}

// 로그인 상태 표시(관리 메뉴·이름표 등 data-auth 요소)
// 페이지를 옮길 때마다 로그인 확인(0.5~1초)을 기다리는 동안 관리 메뉴가 숨었다 나타나면서 메뉴 줄 전체가 옆으로 밀리지 않도록,
// 마지막 로그인 상태를 브라우저에 기억해 두고 처음부터 그 상태로 그립니다. 확인이 끝나면 auth.js 가 실제 상태로 다시 맞춥니다.
// (미리 보여 주는 것일 뿐, 실제 권한은 로그인 확인과 데이터베이스 규칙이 지킵니다)
const EDITOR_KEY = 'pw_editor';
let authState; // 마지막으로 칠한 로그인 상태 (머리글을 다시 그려도 유지)
export function paintAuth(e) {
  authState = e || null;
  $$('[data-auth]').forEach((el) => {
    const need = el.getAttribute('data-auth');
    el.hidden = !(e && (need === 'editor' || (need === 'admin' && e.role === 'admin')));
  });
  $$('.user-chip .user-name').forEach((el) => (el.textContent = e?.name || ''));
  $$('.user-chip .role').forEach((el) => (el.textContent = e ? (e.role === 'admin' ? '운영자' : '가이드') : ''));
}
export function rememberEditor(e) {
  try { e ? localStorage.setItem(EDITOR_KEY, JSON.stringify({ name: e.name || '', role: e.role || 'guide' })) : localStorage.removeItem(EDITOR_KEY); } catch {}
}
function lastEditor() {
  try { return JSON.parse(localStorage.getItem(EDITOR_KEY) || 'null'); } catch { return null; }
}

function headerHtml(menu, links) {
  const groups = menu.groups || [], guide = menu.guide || [];
  const subItem = (href, name, icon, attr) => `<a href="${esc(menuHref(href))}"${extAttr(href)} ${attr}><span class="tb-sub-ico" aria-hidden="true">${guideIllustration(name, icon)}</span><span class="tb-sub-txt">${esc(name)}</span></a>`;
  const subs = {
    groups: groups.length ? `<div class="tb-sub" aria-label="컨텐츠 분류">${groups.map((g) => subItem(`guide.html?c=${encodeURIComponent(g.id)}`, g.name, g.icon, `data-group="${esc(g.id)}"`)).join('')}</div>` : '',
    guide: guide.length ? `<div class="tb-sub" data-menu="guide" aria-label="서버 가이드">${guide.map((x) => subItem(x.href, x.name, x.icon, `data-href="${esc(x.href)}"`)).join('')}</div>` : '',
  };
  const order = navOrder(menu.nav); // 관리 → 상단 메뉴에서 정한 순서
  const items = NAV.slice().sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key)).map((n) => {
    const sub = n.sub ? subs[n.sub] : '';
    const href = n.sub === 'guide' ? guide[0]?.href : n.href;
    if (!href) return ''; // 서버 가이드 항목이 하나도 없으면 숨김
    const a = `<a href="${esc(menuHref(href))}"${extAttr(href)} data-nav="${n.key}"${sub ? ' aria-haspopup="true"' : ''}><span class="tb-ico" aria-hidden="true">${illustration(n.icon)}</span><span>${n.label}</span>${sub ? CHEV_DOWN : ''}</a>`;
    return sub ? `<li class="has-sub">${a}${sub}</li>` : `<li>${a}</li>`;
  }).join('');
  const main = document.querySelector('main');
  if (main && !main.id) main.id = 'main-content';
  return `
    <a class="skip-link" href="#main-content">본문 바로가기</a>
    <div class="tb">
      <a class="tb-brand" href="${ROOT}index.html" aria-label="${esc(SITE.name)} 홈">${PENGUIN}<span>${esc(SITE.name)}</span></a>
      <nav class="tb-nav" aria-label="주요 메뉴">
        <ul>${items}<li data-auth="editor" hidden><a class="tb-admin" href="${ROOT}admin/index.html" data-nav="admin">${ICONS.gear}<span>관리</span></a></li></ul>
      </nav>
      <div class="tb-tools">
        <form class="tb-search" role="search" action="${ROOT}search.html" method="get">
          ${ICONS.search}
          <input type="search" name="q" aria-label="위키 검색" placeholder="무엇이 궁금하세요?" autocomplete="off">
        </form>
        <a class="tb-btn tb-search-link" href="${ROOT}search.html" aria-label="검색">${ICONS.search}</a>
        ${links.discordUrl ? `<a class="tb-btn tb-discord" href="${esc(links.discordUrl)}" target="_blank" rel="noopener" aria-label="디스코드 (새 창)" title="디스코드">${DISCORD}</a>` : ''}
        <button type="button" class="tb-btn tb-theme" data-action="theme" aria-label="라이트·다크 바꾸기" title="라이트 · 다크">${SUN}${MOON}</button>
        <div class="user-chip" data-auth="editor" hidden>
          <span class="user-name"></span>
          <span class="role"></span>
          <button type="button" class="logout" aria-label="로그아웃" data-action="logout">${ICONS.logout}</button>
        </div>
        <button type="button" class="tb-btn tb-menu" aria-label="메뉴 열기" aria-expanded="false" data-action="menu">
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
        </button>
      </div>
    </div>`;
}

let navActive = '', navGroup = '', navSec = '', headerShown = '';
function markNav() {
  const el = $('#site-header');
  if (!el) return;
  el.querySelectorAll('[aria-current]').forEach((a) => a.removeAttribute('aria-current'));
  if (navActive) el.querySelector(`[data-nav="${navActive}"]`)?.setAttribute('aria-current', 'page');
  if (navGroup) el.querySelector(`.tb-sub [data-group="${CSS.escape(navGroup)}"]`)?.setAttribute('aria-current', 'page');
  // 서버 가이드 항목(펭귄법전 · 명령어 …)과 같은 주소면 그 항목과 「서버 가이드」를 켬 (컨텐츠 대신)
  const here = location.pathname.replace(/\/$/, '/index.html') + location.search;
  const hit = [...el.querySelectorAll('.tb-sub[data-menu="guide"] a[data-href]')].find((a) => {
    if (isExt(a.dataset.href)) return false;
    const u = new URL(a.href, location.href);
    return u.pathname + u.search === here || (navSec && a.dataset.href === `guide.html?s=${navSec}`); // 서버 가이드에 걸린 섹션의 문서를 보는 중
  });
  if (hit) {
    el.querySelectorAll('.tb-nav [data-nav][aria-current], .tb-sub [data-group][aria-current]').forEach((a) => a.removeAttribute('aria-current'));
    hit.setAttribute('aria-current', 'page');
    el.querySelector('[data-nav="help"]')?.setAttribute('aria-current', 'page');
  }
}
// 컨텐츠 화면에서 지금 보는 대분류를 펼침 메뉴에 표시
// secId: 보고 있는 문서의 최상위 섹션 (서버 가이드에 「섹션」으로 걸린 항목을 켜는 데 씀)
export function setNavGroup(id, secId = '') { navGroup = id || ''; navSec = secId || ''; markNav(); }

function paintHeader(menu, links) {
  const el = $('#site-header');
  if (!el) return;
  const html = headerHtml(menu, links);
  let cached = null;
  try { cached = localStorage.getItem(HEADER_KEY); } catch {}
  const pre = el.dataset.pre === '1' && cached === html && !headerShown;
  if (html !== headerShown && !pre) { el.className = 'pw-top'; el.innerHTML = html; }
  headerShown = html;
  if (cached !== html) { try { localStorage.setItem(HEADER_KEY, html); } catch {} }
  markNav();
  labelTheme();
  // 로그인 확인이 이미 끝났으면 그 상태, 아니면 지난번 상태로 관리 메뉴 자리를 잡아 둠
  const e = authState !== undefined ? authState : lastEditor();
  if (e || authState !== undefined) paintAuth(e);
}

export function renderHeader(active = '') {
  navActive = active;
  syncCursor();
  paintHeader(cachedMenu(), cachedLinks());
  Promise.all([loadMenu().catch(() => null), loadSiteSettings().catch(() => null)]).then(([m, s]) => {
    paintHeader(m || cachedMenu(), s ? rememberLinks(s) : cachedLinks());
  });
}

// 저장·불러오기 오류를 사람이 읽을 수 있는 문장으로 (관리 화면 토스트용)
export function errText(err) {
  const code = String(err?.code || ''), msg = String(err?.message || err || '');
  if (code.includes('permission-denied') || /insufficient permissions/i.test(msg)) return '권한이 없어 막혔습니다. Firebase 데이터베이스 규칙이 최신으로 게시됐는지 확인해 주세요';
  if (code.includes('unavailable') || code.includes('network') || /network|offline/i.test(msg)) return '네트워크 연결을 확인해 주세요';
  if (code.includes('resource-exhausted')) return '오늘 데이터베이스 사용량 한도를 넘었습니다. 내일 다시 시도해 주세요';
  if (code.includes('invalid-argument') && /bytes|size|exceeds|longer/i.test(msg)) return '내용이 너무 커서 저장할 수 없습니다';
  return msg || '알 수 없는 오류';
}

// 사이트 설정(settings/site) — 페이지마다 한 번만 읽어서 하단 사업자 정보·마우스 커서·홈 화면이 함께 씁니다.
let sitePromise = null;
export function loadSiteSettings() {
  if (!sitePromise) {
    sitePromise = import('./firebase.js')
      .then(({ db, doc, getDoc }) => getDoc(doc(db, 'settings', 'site')))
      .then((snap) => (snap.exists() ? snap.data() : {}));
    sitePromise.catch(() => { sitePromise = null; }); // 실패하면 다음 호출 때 다시 시도
  }
  return sitePromise;
}

// ---------- 하단(푸터): 사이트 지도 + 사업자 정보 ----------
// 사이트 지도: 시작하기 · 컨텐츠(대분류) · 소식 · 정보 · 커뮤니티. 컨텐츠 칸은 관리 → 컨텐츠 메뉴의 대분류를 그대로 씁니다.
// 상호·대표·사업자등록번호는 사이트 설정에서 읽어 채웁니다. 브라우저에 마지막 값을 기억해 두었다가 먼저 보여 주고, 설정을 읽으면 최신 값으로 바꿉니다.
const BIZ_KEY = 'pw_business';
let footBiz = null; // 설정에서 읽은(또는 관리 화면이 넘긴) 사업자 정보
let footMenu = null; // 서버에서 읽은 컨텐츠 대분류 (없으면 기억해 둔 값)
function paintFooter() {
  const el = $('#site-footer');
  if (!el) return;
  const loaded = !!footBiz;
  let b = footBiz;
  if (!b) { try { b = JSON.parse(localStorage.getItem(BIZ_KEY) || 'null'); } catch { b = null; } }
  const known = !!b;
  b = { ...SITE.business, ...(b || {}) };
  // 설정을 읽은 뒤에도 비어 있을 때만 [ ] 자리표시자를 보여 줍니다 (읽는 중에는 빈칸)
  const v = (x, ph) => (x ? esc(x) : loaded ? `<span class="ph">[${ph}]</span>` : '');
  const menu = footMenu || cachedMenu(), links = cachedLinks();
  const A = (href, label) => `<a href="${ROOT}${href}">${esc(label)}</a>`;
  const X = (href, label) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}</a>`;
  const cols = [
    ['서버 가이드', (menu.guide || []).map((x) => (isExt(x.href) ? X(x.href, x.name) : A(x.href, x.name)))],
    ['컨텐츠', [...menu.groups.map((g) => A(`guide.html?c=${encodeURIComponent(g.id)}`, g.name)), A('guide.html', '전체 컨텐츠')]],
    ['소식', [A('patch.html', '패치노트'), A('events.html', '이벤트')]],
    ['정보', [A('prices.html', '시세'), A('search.html', '위키 검색')]],
    ['커뮤니티', [links.discordUrl && X(links.discordUrl, '디스코드'), links.minelistUrl && X(links.minelistUrl, '마인리스트 추천'), mineboardUrl(links) && X(mineboardUrl(links), '마인보드 추천'), links.inquiryUrl && X(links.inquiryUrl, '문의센터')].filter(Boolean)],
  ].filter(([, l]) => l.length);
  el.className = 'pw-foot';
  el.innerHTML = `
    <div class="pf">
      <div class="pf-top">
        <div class="pf-brand">
          <a class="pf-logo" href="${ROOT}index.html">${PENGUIN}<span>${esc(SITE.name)}</span></a>
          <p>함께 살아가는 작은 세상</p>
          ${links.discordUrl ? `<a class="pf-discord" href="${esc(links.discordUrl)}" target="_blank" rel="noopener">${DISCORD}디스코드 참여하기</a>` : ''}
        </div>
        <nav class="pf-map" aria-label="사이트 지도">
          ${cols.map(([h, l]) => `<div class="pf-col"><h2>${h}</h2><ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul></div>`).join('')}
        </nav>
      </div>
      <div class="pf-bottom">
        <div class="pf-legal">
          <a href="${ROOT}guide.html?p=terms">이용약관</a>
          <a class="privacy" href="${ROOT}guide.html?p=privacy">개인정보 처리방침</a>
          <a href="${ROOT}guide.html?p=rules">펭귄법전</a>
        </div>
        <div class="pf-biz"${known || loaded ? '' : ' style="visibility:hidden"'}>
          <span>상호 ${v(b.company, '상호')}</span>
          <span>대표 ${v(b.owner, '대표자명')}</span>
          <span>사업자등록번호 ${v(b.regNo, '000-00-00000')}</span>
        </div>
        <p>Minecraft는 Mojang AB 및 Microsoft의 상표이며, ${esc(SITE.name)}는 Mojang AB나 Microsoft와 제휴 관계가 아닙니다. 이 사이트에는 메이플스토리가 제공한 메이플스토리 서체가 적용되어 있습니다.</p>
        <span class="copy">© ${new Date().getFullYear()} ${esc(SITE.name)}. All rights reserved.</span>
      </div>
    </div>`;
}
export function renderFooter(business) {
  if (business) {
    footBiz = business;
    try { localStorage.setItem(BIZ_KEY, JSON.stringify({ company: business.company || '', owner: business.owner || '', regNo: business.regNo || '' })); } catch {}
    return paintFooter();
  }
  paintFooter();
  Promise.all([loadSiteSettings(), loadMenu().catch(() => null)]).then(([s, m]) => {
    rememberLinks(s);
    if (m) footMenu = m;
    renderFooter(s.business || {});
  }).catch(() => { /* 오프라인이거나 아직 설정 전 */ });
}

// 마우스 커서: 관리 → 사이트 설정에서 올린 작은 PNG(data URL)를 모든 페이지의 커서로 씁니다.
// 브라우저에 저장해 두고 즉시 적용한 뒤, 페이지마다 읽는 사이트 설정에서 최신 값으로 맞춥니다.
const CURSOR_KEY = 'pw_cursor';
export function applyCursor(cursor) {
  const root = document.documentElement;
  const data = safeImageData(cursor?.data);
  if (data) {
    const num = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 2);
    root.style.setProperty('--pw-cursor', `url("${data}") ${num(cursor.hx ?? 2)} ${num(cursor.hy ?? 2)}`);
    root.classList.add('pw-cursor');
  } else {
    root.style.removeProperty('--pw-cursor');
    root.classList.remove('pw-cursor');
  }
  try { cursor && cursor.data ? localStorage.setItem(CURSOR_KEY, JSON.stringify(cursor)) : localStorage.removeItem(CURSOR_KEY); } catch {}
}
export async function syncCursor() {
  try { const c = JSON.parse(localStorage.getItem(CURSOR_KEY) || 'null'); if (c) applyCursor(c); } catch {}
  try {
    const s = await loadSiteSettings();
    applyCursor(s.cursor || null);
  } catch (e) { /* 오프라인이거나 아직 설정 전 */ }
}

// 스크롤 리빌: .reveal 요소가 화면에 들어오면 .in 을 붙여 CSS transition 으로 등장 (한 번만)
// 나중에 추가된 요소가 있으면 initReveal()을 다시 호출하면 됩니다. 움직임 줄이기 설정이면 즉시 표시.
let revealIO = null;
export function initReveal(root = document) {
  const els = $$('.reveal:not(.in)', root);
  if (!els.length) return;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('in')); return; }
  revealIO ||= new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); } });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  els.forEach((el) => revealIO.observe(el));
}

// 간단 토스트 (하단 우측)
export function toast(message, { timeout = 2600 } = {}) {
  let stack = $('#toast-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'toast-stack';
    stack.className = 'toast-stack';
    document.body.appendChild(stack);
  }
  const t = document.createElement('div');
  t.className = 'toast simple';
  t.setAttribute('role', 'status');
  t.textContent = message;
  stack.appendChild(t);
  setTimeout(() => t.remove(), timeout);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('복사했습니다');
    return true;
  } catch {
    toast('복사에 실패했습니다. 직접 선택해 복사해 주세요');
    return false;
  }
}

// 헤더 안 트리거들
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action="logout"]');
  if (btn) {
    document.dispatchEvent(new CustomEvent('pw:logout'));
  }
  const menu = e.target.closest('[data-action="menu"]');
  if (menu) {
    const bar = menu.closest('.tb');
    const open = bar.classList.toggle('open');
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
  }
  if (e.target.closest('[data-action="theme"]')) setTheme(currentTheme() === 'dark' ? 'light' : 'dark');
});
// 펼친 컨텐츠 메뉴는 Esc 로 닫기 (마우스를 올리거나 키보드로 들어가면 열림 — CSS)
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const sub = document.activeElement?.closest?.('.has-sub');
  if (sub) { sub.querySelector(':scope > a')?.focus(); sub.classList.add('closed'); }
});
document.addEventListener('focusin', (e) => { $$('.has-sub.closed').forEach((x) => { if (!x.contains(e.target) || e.target.closest('.tb-sub')) x.classList.remove('closed'); }); });
document.addEventListener('mouseover', (e) => { const x = e.target.closest?.('.has-sub.closed'); if (x && e.target.closest('.tb-sub, .has-sub > a') && !x.matches(':focus-within')) x.classList.remove('closed'); });

// Decorative UI only. No database fields or persistence are changed.
const PENGUIN = `<img class="pw-logo" src="${ROOT}assets/images/penguin-icon.png" width="44" height="44" alt="" decoding="async">`;
export const guideIcon = guideIllustration;
export { illustration };
