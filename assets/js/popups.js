// 하단 우측 알림 팝업 — 이벤트 카운트다운 + 마인리스트 추천
// 규칙
//  - 하트를 하나도 안 눌렀으면 진행 중(팝업 켜진) 이벤트 전부, 하트가 있으면 누른 것만
//  - 닫으면 그날은 다시 안 뜸 (브라우저 저장)
//  - 서버 추천(마인리스트 · 마인보드): 설정한 시간대에만. 누른 단추만 사라지고 둘 다 누르면 그날은 끝, 닫기 후 다음 시간대에 다시
import { listEvents, getPopupSettings, getHearts, popupWindows } from './content.js';
import { popupPhase, eventOccurrence, popupEndsAt, inDailyWindow, fmtRemaining, todayKST, fmtKST, WEEKDAYS } from './time.js';
import { esc, ROOT, safeUrl, MINEBOARD_URL } from './ui.js';

const STAR = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#BA7517" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/></svg>';
const FLAME = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#A63A2B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3 0-6 1-9z"/></svg>';
const CLOCK = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#A63A2B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9 2h6"/></svg>';
const CLOSE ='<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

// token: 같은 값이 저장돼 있으면 닫힌 것. 기본은 오늘 날짜(그날만 숨김), 시작·종료 알림은 회차(그 회차 동안 숨김)
const dismissed = (key, token = todayKST()) => { try { return localStorage.getItem(`pw_dismiss_${key}`) === token; } catch { return false; } };
const dismiss = (key, token = todayKST()) => { try { localStorage.setItem(`pw_dismiss_${key}`, token); } catch {} };

function stack() {
  let s = document.getElementById('popup-stack');
  if (!s) {
    s = document.createElement('div');
    s.id = 'popup-stack';
    s.className = 'toast-stack';
    document.body.appendChild(s);
  }
  return s;
}

export async function initPopups() {
  let events = [], settings = null;
  try {
    [events, settings] = await Promise.all([listEvents(), getPopupSettings()]);
  } catch (e) {
    console.warn('popups: load failed', e);
    return;
  }
  const hearts = new Set(getHearts());
  const timers = [];

  // 이벤트 팝업
  // 시작·종료 알림은 「이벤트id + 단계」를 키로, 회차 시작 시각을 토큰으로 써서 그 회차 동안만 숨깁니다
  const now = new Date();
  const candidates = events
    .map((ev) => {
      const phase = popupPhase(ev, now);
      if (!phase) return null;
      const edge = phase === 'start' || phase === 'end';
      const occ = edge ? eventOccurrence(ev, now) : null;
      return { ev, phase, key: edge ? `ev_${ev.id}_${phase}` : `ev_${ev.id}`, token: edge ? String(occ?.start?.getTime() ?? occ?.end?.getTime() ?? '') : undefined };
    })
    .filter((c) => c && !dismissed(c.key, c.token) && (hearts.size === 0 || hearts.has(c.ev.id)));
  candidates.slice(0, 3).forEach(({ ev, phase, key, token }) => {
    const el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    const endsAt = popupEndsAt(ev);
    const link = safeUrl(ev.link ? (ev.link.startsWith('http') ? ev.link : `${ROOT}${ev.link}`) : '') || `${ROOT}events.html`;
    const endDay = ev.kind === 'weekly' ? `${WEEKDAYS[ev.weekEndDay]} ` : ev.kind === 'monthly' ? `${Number(fmtKST(endsAt).slice(8, 10))}일 ` : '';
    const endText = endsAt ? `${endDay}${fmtKST(endsAt).slice(11)} 종료` : '';
    const sub = phase === 'start' ? `시작했어요${endText ? ` · ${endText}` : ''}`
      : phase === 'end' ? `곧 끝나요${endText ? ` · ${endText}` : ''}`
      : endText || '진행 중';
    el.innerHTML = `${phase === 'end' ? CLOCK : FLAME}
      <div class="grow">
        <a href="${esc(link)}" style="text-decoration:none; color:inherit; font-size:14px">${esc(ev.name)}</a>
        <div class="sub">${esc(sub)}</div>
      </div>
      <span class="count" data-count></span>
      <button type="button" class="close" aria-label="알림 닫기">${CLOSE}</button>`;
    el.querySelector('.close').addEventListener('click', () => { dismiss(key, token); el.remove(); });
    stack().appendChild(el);
    const countEl = el.querySelector('[data-count]');
    const tick = () => {
      if (!endsAt) { countEl.textContent = ''; return; }
      const ms = endsAt - new Date();
      countEl.textContent = fmtRemaining(ms);
      if (ms <= 0) { el.remove(); timers.forEach(clearInterval); }
    };
    tick();
    timers.push(setInterval(tick, 1000));
  });

  // 서버 추천: 시간대 여러 개. 닫기 → 그 시간대만 오늘 숨김, 단추를 누르면 그 사이트는 오늘 끝 (자정 지나면 새 날)
  // 마인리스트 · 마인보드 둘 다 오늘 눌렀으면 안 뜸. 페이지를 켜 둔 채 시간대에 들어서도 뜨도록 1분마다 다시 확인합니다.
  const windows = popupWindows(settings);
  const sites = [
    ['ml_voted', '마인리스트', safeUrl(settings?.url)],
    ['mb_voted', '마인보드', settings?.mbUrl === undefined || settings?.mbUrl === null ? MINEBOARD_URL : safeUrl(settings.mbUrl)],
  ].filter(([, , u]) => u);
  let mlEl = null;
  const showMinelist = () => {
    const todo = sites.filter(([k]) => !dismissed(k));
    if (mlEl || !settings?.enabled || !todo.length) return;
    const idx = windows.findIndex((w, i) => inDailyWindow(w.start, w.end) && !dismissed(`ml_${i}`));
    if (idx < 0) return;
    const w = windows[idx];
    const el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.innerHTML = `${STAR}
      <div class="grow">
        <div style="font-size:14px">${esc(w.text || settings.text || '서버 추천으로 펭귄마을을 응원해 주세요')}</div>
        <div class="sub">${esc(w.start)} ~ ${esc(w.end)} · 추천은 하루 한 번</div>
      </div>
      <div class="vote-btns">${todo.map(([k, name, u]) => `<a class="btn sm primary" data-vote="${k}" href="${esc(u)}" target="_blank" rel="noopener">${name}</a>`).join('')}</div>
      <button type="button" class="close" aria-label="알림 닫기">${CLOSE}</button>`;
    const close = () => { el.remove(); mlEl = null; };
    el.querySelector('.close').addEventListener('click', () => { dismiss(`ml_${idx}`); close(); });
    el.querySelectorAll('[data-vote]').forEach((a) => a.addEventListener('click', () => {
      dismiss(a.dataset.vote);
      setTimeout(() => { a.remove(); if (!el.querySelector('[data-vote]')) close(); }, 300);
    }));
    stack().appendChild(el);
    mlEl = el;
    // 시간대가 끝나면 스스로 사라짐
    const check = setInterval(() => { if (!inDailyWindow(w.start, w.end)) { close(); clearInterval(check); } }, 30000);
  };
  showMinelist();
  setInterval(showMinelist, 60000);
}

initPopups();
