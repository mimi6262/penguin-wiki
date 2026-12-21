// 2차 데이터 접근: 패치노트 · 카테고리 · 이벤트 · 명령어 · 팝업 설정
import {
  db, collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, limit, serverTimestamp,
} from './firebase.js';
import { esc, safeColor } from './ui.js';
import { todayKST } from './time.js';

const rows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));
const stamp = (by) => ({ updatedAt: serverTimestamp(), updatedBy: by });

// ---------- 패치노트 카테고리 ----------
// patchCategories/{id}: { name, color, order }
export const DEFAULT_COLORS = ['#A63A2B', '#3F6B4F', '#3A5A78', '#BA7517', '#6E5A8C', '#3B2414', '#5F5E5A'];
export async function listCategories() {
  return rows(await getDocs(query(collection(db, 'patchCategories'), orderBy('order')))).map((c) => ({ ...c, color: safeColor(c.color) }));
}
export async function saveCategory(id, data) {
  if (id) { await updateDoc(doc(db, 'patchCategories', id), data); return id; }
  return (await addDoc(collection(db, 'patchCategories'), data)).id;
}
export async function deleteCategory(id) { await deleteDoc(doc(db, 'patchCategories', id)); }

// ---------- 패치노트 ----------
// patchNotes/{id}: { date 'YYYY-MM-DD', title, body, categories: [name], status: 'published'|'draft' }
// 복합 색인이 필요 없도록 조건만 걸고 날짜 정렬은 브라우저에서 합니다.
// 게시 상태여도 날짜가 미래(KST)면 예약 게시: 유저에게는 그 날짜가 되어야 보이고, 편집자에게는 scheduled 표시로 보입니다.
export const isScheduled = (n, today = todayKST()) => n.status === 'published' && String(n.date || '') > today;
// 제목을 비우면 날짜로 「11월 5일 패치노트」. 비워 둔 글(titleManual false)은 저장된 제목 대신 항상 날짜 제목으로 보입니다.
export function autoPatchTitle(date) {
  const [, m, d] = String(date || '').split('-').map(Number);
  return m && d ? `${m}월 ${d}일 패치노트` : '패치노트';
}
export const patchTitle = (n) => (n.titleManual && n.title ? n.title : autoPatchTitle(n.date));
export async function listPatchNotes({ editorView = false, max = 100 } = {}) {
  const col = collection(db, 'patchNotes');
  const today = todayKST();
  let list = rows(await getDocs(editorView ? col : query(col, where('status', '==', 'published'))));
  list = editorView ? list.map((n) => ({ ...n, scheduled: isScheduled(n, today) })) : list.filter((n) => !isScheduled(n, today));
  return list.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.createdAt?.toMillis?.() || 0).localeCompare(String(a.createdAt?.toMillis?.() || 0))).slice(0, max);
}
export async function savePatchNote(id, data, by) {
  const payload = { ...data, ...stamp(by) };
  if (id) { await updateDoc(doc(db, 'patchNotes', id), payload); return id; }
  return (await addDoc(collection(db, 'patchNotes'), { ...payload, createdAt: serverTimestamp() })).id;
}
export async function deletePatchNote(id) { await deleteDoc(doc(db, 'patchNotes', id)); }

// 본문에서 [카테고리] 헤더를 순서대로 추출 (제목 자동 생성용)
export function extractCategories(body) {
  const out = [];
  (body || '').split('\n').forEach((line) => {
    const m = line.match(/^\s*\[([^\]]{1,40})\]/);
    if (m && !out.includes(m[1].trim())) out.push(m[1].trim());
  });
  return out;
}

// 인라인: **굵게**, `코드`, [텍스트](url)
function inline(text) {
  let s = esc(text);
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  return s;
}

// 표: | 로 시작하는 줄이 두 줄 이상 이어지면 표. 둘째 줄이 |:---:|---| 같은 구분 줄이면 첫 줄은 머리글 (:---: 가운데 · ---: 오른쪽)
export const isTableRow = (line) => /^\s*\|.*\|/.test(line);
export const isTableSep = (line) => /^\s*\|?(\s*:?-+:?\s*\|)+\s*(:?-+:?\s*)?$/.test(line) && line.includes('-');
export const tableCells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
function renderTable(rows) {
  const hasHead = rows.length > 1 && isTableSep(rows[1]);
  const align = hasHead ? tableCells(rows[1]).map((c) => (/^:-+:$/.test(c) ? 'center' : /-:$/.test(c) ? 'right' : '')) : [];
  const head = hasHead ? tableCells(rows[0]) : null;
  const body = rows.slice(hasHead ? 2 : 0).filter((r) => !isTableSep(r)).map(tableCells);
  const cols = Math.max(head ? head.length : 0, ...body.map((r) => r.length));
  const cell = (tag, text, i) => `<${tag}${align[i] ? ` style="text-align:${align[i]}"` : ''}>${inline(text || '')}</${tag}>`;
  const tr = (cells, tag) => `<tr>${Array.from({ length: cols }, (_, i) => cell(tag, cells[i], i)).join('')}</tr>`;
  return `<div class="pn-table"><table>${head ? `<thead>${tr(head, 'th')}</thead>` : ''}<tbody>${body.map((r) => tr(r, 'td')).join('')}</tbody></table></div>`;
}

// 패치노트 본문 → HTML.  [카테고리] 줄은 색 배지 헤더, ## 줄은 소제목, ㆍ/-/* 줄은 항목, 들여쓴 항목은 하위 항목, | 줄은 표
export function renderPatchBody(body, categories = []) {
  const color = (name) => safeColor(categories.find((c) => c.name === name)?.color);
  const lines = (body || '').replace(/\r/g, '').split('\n');
  let html = '', depth = 0, gaps = 0;
  const closeTo = (d) => { while (depth > d) { html += '</ul>'; depth--; } };
  const openTo = (d) => { while (depth < d) { html += '<ul>'; depth++; } };
  // 빈 줄은 한 줄 높이 간격으로 (엔터 두 번 = 빈 줄 하나). 본문 맨 앞 · 맨 뒤 빈 줄은 무시
  const flushGaps = () => { if (html) html += '<div class="pn-gap" aria-hidden="true"></div>'.repeat(gaps); gaps = 0; };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/\t/g, '  ');
    if (isTableRow(line) && isTableRow(lines[i + 1] || '')) {
      const rows = [];
      while (i < lines.length && isTableRow(lines[i])) rows.push(lines[i++]);
      i--;
      closeTo(0); flushGaps();
      html += renderTable(rows);
      continue;
    }
    const cat = line.match(/^\s*\[([^\]]{1,40})\]\s*(.*)$/);
    if (cat) {
      closeTo(0); flushGaps();
      html += `<h3 class="pn-cat"><span class="tag fill" style="background:${color(cat[1].trim())};border-color:${color(cat[1].trim())}">${esc(cat[1].trim())}</span>${cat[2] ? `<span>${inline(cat[2])}</span>` : ''}</h3>`;
      continue;
    }
    // ## 소제목 (# ~ ####)
    const hd = line.match(/^\s*#{1,4}\s+(.+)$/);
    if (hd) {
      closeTo(0); flushGaps();
      html += `<h4 class="pn-sub">${inline(hd[1].trim())}</h4>`;
      continue;
    }
    // ** 로 시작하는 줄은 굵은 글씨지 항목이 아님 (*항목 · * 항목은 항목)
    const li = line.match(/^(\s*)(ㆍ|-|\*(?!\*)|•)\s*(.*)$/);
    if (li) {
      const d = li[1].length >= 2 || (li[2] === 'ㆍ' && /^ㆍ/.test(li[3])) ? 2 : 1;
      const text = li[3].replace(/^ㆍ\s*/, '');
      closeTo(d); flushGaps(); openTo(d);
      html += `<li>${inline(text)}</li>`;
      continue;
    }
    if (!line.trim()) { closeTo(0); gaps++; continue; }
    closeTo(0); flushGaps();
    html += `<p>${inline(line.trim())}</p>`;
  }
  closeTo(0);
  return html;
}

// ---------- 이벤트 ----------
// events/{id}: { name, kind:'period'|'always'|'weekly'|'monthly', startAt, endAt, dailyStart, dailyEnd, dailyTimes(['HH:MM'…]), dailyDuration(분), weekStartDay(0=일~6=토), weekStart, weekEndDay, weekEnd, monthStartDay(1~31), monthStart, monthEndDay, monthEnd, link, popup, popupMode('during'|'edges'), popupStart, popupEnd, popupStartHours, popupEndHours, note }
export async function listEvents() {
  return rows(await getDocs(query(collection(db, 'events'), orderBy('createdAt', 'desc'))));
}
export async function saveEvent(id, data, by) {
  const payload = { ...data, ...stamp(by) };
  if (id) { await updateDoc(doc(db, 'events', id), payload); return id; }
  return (await addDoc(collection(db, 'events'), { ...payload, createdAt: serverTimestamp() })).id;
}
export async function deleteEvent(id) { await deleteDoc(doc(db, 'events', id)); }

// ---------- 명령어 ----------
// commands/{id}: { command, aliases, desc, permission, category, order }
export async function listCommands() {
  return rows(await getDocs(query(collection(db, 'commands'), orderBy('order'))));
}
export async function saveCommand(id, data, by) {
  const payload = { ...data, ...stamp(by) };
  if (id) { await updateDoc(doc(db, 'commands', id), payload); return id; }
  return (await addDoc(collection(db, 'commands'), { ...payload, createdAt: serverTimestamp() })).id;
}
export async function deleteCommand(id) { await deleteDoc(doc(db, 'commands', id)); }

// ---------- 팝업 설정 ----------
// popups/minelist: { enabled, url(마인리스트), mbUrl(마인보드, 저장 전이면 기본 주소), text, windows: [{ start, end, text }] }  — 하루 여러 시간대 (최대 4)
export const DEFAULT_ML_WINDOWS = [
  { start: '23:30', end: '23:59', text: '오늘 추천, 아직 안 하셨다면 자정 전에 부탁드려요' },
  { start: '00:00', end: '00:30', text: '날짜가 바뀌어 추천이 다시 가능해요' },
  { start: '12:00', end: '13:00', text: '' },
  { start: '18:00', end: '19:00', text: '' },
];
export function popupWindows(s) {
  if (Array.isArray(s?.windows) && s.windows.length) return s.windows.filter((w) => w && w.start && w.end).slice(0, 4);
  if (s?.start && s?.end) return [{ start: s.start, end: s.end, text: '' }]; // 예전 저장 형식
  return [];
}
export async function getPopupSettings() {
  const snap = await getDoc(doc(db, 'popups', 'minelist'));
  return snap.exists() ? snap.data() : { enabled: false, windows: [DEFAULT_ML_WINDOWS[0]], text: '', url: '' };
}
export async function savePopupSettings(data, by) {
  // start/end 는 예전(시간대 1개) 저장 형식. 비워 두지 않으면 시간대를 모두 지웠을 때 옛 시간대가 되살아납니다
  await setDoc(doc(db, 'popups', 'minelist'), { ...data, start: null, end: null, ...stamp(by) }, { merge: true });
}

// ---------- 하트 (브라우저 저장) ----------
const HEART_KEY = 'pw_hearts';
export function getHearts() { try { return JSON.parse(localStorage.getItem(HEART_KEY) || '[]'); } catch { return []; } }
export function toggleHeart(id) {
  const set = new Set(getHearts());
  set.has(id) ? set.delete(id) : set.add(id);
  try { localStorage.setItem(HEART_KEY, JSON.stringify([...set])); } catch {}
  return set.has(id);
}

// ---------- 시세 ----------
// prices/{id}: { name, category, price, prevPrice, unit, history: [{ d:'YYYY-MM-DD', p }], updatedAt, updatedBy, source }
// settings/prices: { note, comingSoon }  — 데이터 출처·갱신 주기 안내 문구 · 「준비 중」으로 가리기(유저에게 시세 대신 준비 중 화면)
export function priceId(name) {
  return String(name || '').trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'item';
}
export async function listPrices() {
  return rows(await getDocs(query(collection(db, 'prices'), orderBy('name'))));
}
export async function getPriceNote() {
  const snap = await getDoc(doc(db, 'settings', 'prices'));
  return snap.exists() ? (snap.data().note || '') : '';
}
export async function getPriceSettings() {
  const snap = await getDoc(doc(db, 'settings', 'prices'));
  return snap.exists() ? snap.data() : {};
}
export async function setPricesComingSoon(on, by) {
  await setDoc(doc(db, 'settings', 'prices'), { comingSoon: !!on, ...stamp(by) }, { merge: true });
}
export async function savePriceNote(note, by) {
  await setDoc(doc(db, 'settings', 'prices'), { note, ...stamp(by) }, { merge: true });
}
// 한 건 저장(업서트). 가격이 바뀌면 prevPrice와 오늘 이력을 갱신
export async function savePrice(item, by, today) {
  const id = priceId(item.name);
  const ref = doc(db, 'prices', id);
  const prev = await getDoc(ref);
  const old = prev.exists() ? prev.data() : null;
  const price = Number(item.price);
  let history = Array.isArray(old?.history) ? [...old.history] : [];
  const last = history[history.length - 1];
  if (last && last.d === today) last.p = price; else history.push({ d: today, p: price });
  history = history.slice(-14);
  const prevPrice = old && old.price !== price ? old.price : (old?.prevPrice ?? null);
  // 분류·단위: 값을 넘기면(빈칸 포함) 그대로 저장, 안 넘기면(undefined) 기존 값 유지 — 관리 화면에서 빈칸으로 지울 수 있게
  const keep = (v, o) => (v === undefined || v === null ? (o || '') : String(v)).trim();
  await setDoc(ref, {
    name: item.name.trim(), category: keep(item.category, old?.category), unit: keep(item.unit, old?.unit),
    price, prevPrice, history, source: item.source || 'manual', ...stamp(by),
    ...(old ? {} : { createdAt: serverTimestamp() }),
  }, { merge: true });
  return id;
}
export async function deletePrice(id) { await deleteDoc(doc(db, 'prices', id)); }

// 붙여넣기 파서: CSV(이름,분류,가격[,단위]) 또는 JSON 배열 [{name, category, price, unit}]
export function parsePriceImport(text) {
  const t = (text || '').trim();
  if (!t) return [];
  if (t.startsWith('[') || t.startsWith('{')) {
    const j = JSON.parse(t);
    const arr = Array.isArray(j) ? j : (Array.isArray(j.items) ? j.items : []);
    return arr.map((x) => ({ name: String(x.name || x.item || '').trim(), category: String(x.category || '').trim(), price: Number(x.price), unit: String(x.unit || '').trim() })).filter((x) => x.name && Number.isFinite(x.price));
  }
  return t.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const c = line.split(/\s*[,\t]\s*/);
    if (c.length < 2) return null;
    const hasCat = c.length >= 3 && Number.isFinite(Number(c[2].replace(/[^\d.-]/g, '')));
    const name = c[0], category = hasCat ? c[1] : '', priceRaw = hasCat ? c[2] : c[1], unit = hasCat ? (c[3] || '') : (c[2] || '');
    const price = Number(String(priceRaw).replace(/[^\d.-]/g, ''));
    return name && Number.isFinite(price) ? { name, category, price, unit } : null;
  }).filter(Boolean).filter((x) => !/^(이름|name|아이템)$/i.test(x.name));
}
