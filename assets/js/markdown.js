// 마크다운 렌더링 — marked + DOMPurify (CDN ESM)
// 확장 문법
//   > [!안내] 내용        → 안내 상자(callout). 라벨은 자유 (안내 / 주의 / 팁 ...)
//   `/명령어`             → 누르면 명령어 페이지의 그 줄로 가는 단추
//   :::카드 … :::         → 그림 블록 (wiki-blocks.js)
import { marked } from 'https://cdn.jsdelivr.net/npm/marked@12.0.2/lib/marked.esm.js';
import DOMPurify from 'https://cdn.jsdelivr.net/npm/dompurify@3.1.6/dist/purify.es.mjs';
import { esc, ROOT } from './ui.js';
import { mountVideo } from './media.js';
import { takeBlocks, itemNames } from './wiki-blocks.js';

marked.setOptions({ gfm: true, breaks: true });
// 취소선은 ~~글자~~ 만. 물결표 하나(1~3레벨은 …, 4~5레벨은 …)는 범위를 적을 때 쓰므로 글자 그대로 둠
marked.use({ tokenizer: { del(src) {
  const m = /^~~(?=\S)([\s\S]*?\S)~~/.exec(src);
  return m ? { type: 'del', raw: m[0], text: m[1], tokens: this.lexer.inlineTokens(m[1]) } : undefined;
} } });

const GO_ICON = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>';

function slugify(text, used) {
  let base = text.trim().toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s+/g, '-') || 'section';
  let s = base, i = 2;
  while (used.has(s)) s = `${base}-${i++}`;
  used.add(s);
  return s;
}

// callout: blockquote 첫 줄이 [!라벨] 로 시작하면 변환
function transformCallouts(html) {
  return html.replace(/<blockquote>\s*<p>\[!([^\]]{1,12})\]\s*([\s\S]*?)<\/blockquote>/g, (m, label, rest) => {
    return `<div class="callout"><div><span class="callout-title">${esc(label)}</span><p>${rest}</div></div>`;
  });
}

// 인라인 코드가 / 로 시작하면 명령어 페이지로 가는 단추로 (설명 · 복사는 그 페이지에서)
// 관리 화면(편집 미리보기 · 이력)에서는 쓰던 글을 두고 나가지 않도록 새 창으로
const CMD_TARGET = location.pathname.includes('/admin/') ? ' target="_blank" rel="noopener"' : '';
const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
function transformCommands(html) {
  return html.replace(/<code>(\/[^<]{1,80})<\/code>/g, (m, cmd) =>
    `<a class="cmd" href="${ROOT}commands.html?cmd=${encodeURIComponent(unesc(cmd))}"${CMD_TARGET} title="명령어 설명 보기">${cmd}${GO_ICON}</a>`);
}

// 코드(<pre> · <code>)와 태그 안은 그대로 두고 글자만 바꿈
const outsideCode = (html, fn) => html.split(/(<pre[\s\S]*?<\/pre>|<code>[\s\S]*?<\/code>|<[^>]+>)/).map((s, i) => (i % 2 ? s : fn(s))).join('');

// 업로드 이미지: ![설명](img:문서ID) → Firestore images/{id} 의 data URL 로 나중에 채움 (resolveImages)
function transformUploadedImages(md) {
  return (md || '').replace(/!\[([^\]]*)\]\(img:([A-Za-z0-9_-]{1,40})\)/g, (m, alt, id) =>
    `<img data-pw-img="${id}" alt="${esc(alt)}">`);
}

// 「**100%**여도」 · 「가**(괄호)**」 처럼 굵게 표시의 안쪽 끝이 문장부호이고 바깥에 글자가 바로 붙으면
// 마크다운 규칙상 굵게가 닫히지 않아 ** 가 그대로 보임 (한글은 조사가 붙어 자주 생김) → 그런 경우만 <strong> 으로 바꿈
// 「**`/길라잡이`**를」 처럼 인라인 코드를 굵게 감싼 경우도 같음 (코드 끝 ` 가 문장부호라서)
// 코드 블록(```) · 인라인 코드(`…`) 안은 건드리지 않음 — 인라인 코드는 잠시 자리표(\u0001n\u0002)로 바꿔 두고 끝나면 되돌림
const PUNCT = /[\p{P}\p{S}\u0001\u0002]/u, WORD = /[\p{L}\p{N}]/u;
function fixTightBold(md) {
  let fence = false;
  return (md || '').split('\n').map((line) => {
    if (/^\s*(```|~~~)/.test(line)) { fence = !fence; return line; }
    if (fence || !line.includes('**')) return line;
    const codes = [];
    const safe = line.replace(/`[^`]*`/g, (c) => `\u0001${codes.push(c) - 1}\u0002`);
    return safe.replace(/\*\*(?=\S)([^*\n]*?\S)\*\*/g, (m, inner, at, s) => {
      const before = s[at - 1] || '', after = s[at + m.length] || '';
      const tight = (PUNCT.test(inner.slice(-1)) && WORD.test(after)) || (PUNCT.test(inner[0]) && WORD.test(before));
      return tight ? `<strong>${inner}</strong>` : m;
    }).replace(/\u0001(\d+)\u0002/g, (m, n) => codes[n]);
  }).join('\n');
}

export function renderMarkdown(md) {
  const ready = (s) => transformUploadedImages(fixTightBold(s));
  const blocks = takeBlocks(md, { block: (s) => marked.parse(ready(s)), inline: (s) => marked.parseInline(ready(s)) });
  const raw = blocks.restore(marked.parse(ready(blocks.text)));
  // 표는 감싸는 상자 안에서만 가로 스크롤 (표 자체는 본문 폭을 꽉 채움)
  const html = transformCommands(transformCallouts(outsideCode(raw, itemNames))).replace(/<table>/g, '<div class="table-wrap"><table>').replace(/<\/table>/g, '</table></div>');
  const clean = DOMPurify.sanitize(html, { ADD_ATTR: ['data-pw-img', 'target'] });
  return labelTableCells(clean);
}

// 표 칸마다 머리글 이름을 data-label 로 붙임 — 휴대폰에서 칸이 4개 이상인 표를 줄마다 카드로 보여 줄 때 씀 (site.css 「휴대폰 표」)
function labelTableCells(html) {
  if (!html.includes('<table')) return html;
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  tpl.content.querySelectorAll('table').forEach((t) => {
    const heads = [...t.querySelectorAll('thead th')].map((th) => th.textContent.trim());
    t.querySelectorAll('tbody tr').forEach((tr) => [...tr.children].forEach((td, i) => { if (heads[i]) td.dataset.label = heads[i]; }));
    t.querySelectorAll('td').forEach(levelChips);
    if ((heads.includes('인챈트') || heads.includes('인첸트')) && ['적용 장비', '최대 레벨'].every((h) => heads.includes(h))) enchantTable(t, heads);
    else if (['가져갈 것', '할 일'].includes(heads[0]) && ['의뢰 이름', '퀘스트'].includes(heads.at(-1))) t.classList.add('quests'); // 휴대폰에서 두 줄로 (site.css)
    else if (heads[0] === '장' && heads[1] === '할 일') t.classList.add('steps'); // RPG 길라잡이: 휴대폰에서 번호 옆에 할 일, 그 아래 보상 (site.css)
    else if ((heads.length > 4 || heads[1] === '이지') && [...t.querySelectorAll('tbody td:not(:first-child)')].every((td) => /^[\d.,%]+$/.test(td.textContent.trim()))) t.classList.add('nums'); // 휴대폰에서도 표 그대로
    else if (heads.length === 2 && heads[0] === '장비' && /인첸트|인챈트/.test(heads[1])) poolTable(t);
  });
  return tpl.innerHTML;
}

// 「I 15% · II 25% · III 35%」 같은 칸 → 레벨마다 칩 하나 (줄은 칩 사이에서만 바뀜, 마지막 레벨은 강조)
// 앞에 「쿨타임:」 같은 짧은 이름표가 있으면 칩 앞에 따로 둠. 모양이 다르면 손대지 않음
const ROMAN = /^(?=[IVX])(X|IX|IV|V?I{0,3})$/;
function levelChips(td) {
  const m = td.textContent.trim().match(/^(?:([^:·]{1,12}):\s*)?(.+)$/);
  if (!m) return;
  const parts = m[2].split(/\s*·\s*/).map((s) => s.match(/^(\S+)\s+(.+)$/));
  let chips;
  if (parts.every((p) => p && ROMAN.test(p[1]))) chips = parts.map((p) => [p[1], p[2]]);
  else {
    // 「I·II·III 상시 적용」 처럼 여러 레벨이 한 값을 같이 쓰는 경우 → 칩 하나
    const one = m[2].match(/^((?:X|IX|IV|V?I{0,3})(?:\s*·\s*(?:X|IX|IV|V?I{0,3}))+)\s+(.+)$/);
    if (!one) return;
    chips = [[one[1].replace(/\s*·\s*/g, '·'), one[2]]];
  }
  const list = document.createElement('span'); // 휴대폰 카드에서 칩들이 한 칸 안에 같이 있도록 한 덩어리로
  list.className = 'lv-list';
  if (m[1]) list.append(Object.assign(document.createElement('span'), { className: 'lv-label', textContent: m[1] }));
  chips.forEach(([lv, val], i) => {
    const c = document.createElement('span');
    c.className = 'lv-chip' + (i === chips.length - 1 && chips.length > 1 ? ' max' : '');
    c.append(Object.assign(document.createElement('b'), { textContent: lv }), val);
    list.append(c);
  });
  td.textContent = '';
  td.append(list);
}

// 인챈트 표: 장비를 이름 아래 태그로 합치고, 최대 레벨은 배지로, 바로 위 제목(🔵 엘리트 …)의 등급 색을 입힘
function enchantTable(t, heads) {
  const eq = heads.indexOf('적용 장비');
  const mx = heads.indexOf('최대 레벨');
  t.classList.add('ench');
  const h2 = t.closest('.table-wrap')?.previousElementSibling;
  const title = h2 && /^H[2-4]$/.test(h2.tagName) ? h2.textContent : '';
  const tier = /레전더리|🟡/.test(title) ? 'legend' : /유니크|🟢/.test(title) ? 'unique' : /엘리트|🔵/.test(title) ? 'elite' : '';
  if (tier) t.classList.add('tier-' + tier);
  t.querySelectorAll('tr').forEach((tr) => {
    const cells = [...tr.children];
    const first = cells[0], eqCell = cells[eq], mxCell = cells[mx];
    if (!eqCell || !first) return;
    if (tr.parentElement.tagName === 'THEAD') {
      first.textContent = '인챈트 · 장비';
      if (mxCell) mxCell.textContent = '최대';
    } else {
      const name = document.createElement('div');
      name.className = 'ench-name';
      name.append(...first.childNodes);
      first.append(name);
      const tags = document.createElement('div');
      tags.className = 'ench-tags';
      eqCell.textContent.split(/\s*[·,/]\s*/).filter(Boolean).forEach((s) => tags.append(Object.assign(document.createElement('span'), { className: 'ench-tag', textContent: s })));
      first.append(tags);
      if (mxCell && ROMAN.test(mxCell.textContent.trim())) {
        const v = mxCell.textContent.trim();
        mxCell.textContent = '';
        mxCell.append(Object.assign(document.createElement('span'), { className: 'ench-lv', textContent: v }));
        mxCell.dataset.label = '최대';
      }
    }
    eqCell.remove();
  });
}

// 바닐라 「장비 | 후보 인챈트」 표: 장비 이름은 크게, 후보 인챈트는 하나씩 칩으로
function poolTable(t) {
  t.classList.add('ench', 'ench-pool');
  t.querySelectorAll('tbody tr').forEach((tr) => {
    const [first, list] = tr.children;
    if (!first || !list) return;
    const name = document.createElement('div');
    name.className = 'ench-name';
    name.textContent = first.textContent.trim().split(/\s*·\s*/).join(' · ');
    first.textContent = '';
    first.append(name);
    const picks = document.createElement('div');
    picks.className = 'ench-picks';
    list.textContent.split(/\s*[·,]\s*/).map((s) => s.trim()).filter(Boolean).forEach((s) => picks.append(Object.assign(document.createElement('span'), { className: 'ench-pick', textContent: s })));
    list.textContent = '';
    list.append(picks);
  });
}

// 렌더된 컨테이너에 목차 id 부여 + 목차 목록 반환 (업로드 이미지도 여기서 채웁니다)
export function decorate(container) {
  const used = new Set();
  const toc = [];
  container.querySelectorAll('h2, h3').forEach((h) => {
    const id = slugify(h.textContent, used);
    h.id = id;
    toc.push({ id, text: h.textContent, level: h.tagName === 'H2' ? 2 : 3 });
  });
  splitWays(container);
  container.querySelectorAll('a[href^="http"]').forEach((a) => {
    a.target = '_blank';
    a.rel = 'noopener';
  });
  container.querySelectorAll('.skill-map').forEach((box) => skillMap(box, container));
  resolveImages(container);
  enchantFilter(container);
  return toc;
}

// 「## 방법 1. 제목」 「## 방법 2. 제목」 → 방법마다 색이 다른 칸으로 나눔 (다음 큰 제목 전까지 한 칸)
function splitWays(container) {
  [...container.querySelectorAll(':scope > h2')].forEach((h) => {
    const m = h.textContent.match(/^\s*방법\s*([1-9])\s*[.:]\s*(.+)$/);
    if (!m) return;
    const box = document.createElement('section');
    box.className = `way way-${m[1] % 2 ? 'a' : 'b'}`;
    const rest = [];
    for (let el = h.nextElementSibling; el && el.tagName !== 'H2'; el = el.nextElementSibling) rest.push(el);
    h.before(box);
    box.append(h, ...rest);
    const tag = document.createElement('span');
    tag.className = 'way-n';
    tag.textContent = `방법 ${m[1]}`;
    h.replaceChildren(tag, ` ${m[2]}`);
  });
}

// 스킬 지도(:::스킬지도): 「처음 배우는 스킬」 · 「왼쪽 길」 · 「오른쪽 길」 표와 「마지막 스킬: 이름」 제목을 읽어 두 갈래 지도로 그림
// 길 단추나 스킬을 누르면 그 설명이 있는 자리로 내려감. 제목이 하나라도 없으면 지도를 그리지 않음
function skillMap(box, container) {
  const heads = [...container.querySelectorAll('h2')];
  const find = (text) => heads.find((h) => h.textContent.trim().startsWith(text));
  const [first, left, right, last] = ['처음 배우는 스킬', '왼쪽 길', '오른쪽 길', '마지막 스킬'].map(find);
  if (!first || !left || !right || !last) { box.remove(); return; }
  const until = (h, sel) => { // 다음 큰 제목 전까지에서 찾기
    for (let el = h.nextElementSibling; el && el.tagName !== 'H2'; el = el.nextElementSibling) {
      const hit = el.matches(sel) ? el : el.querySelector(sel);
      if (hit) return hit;
    }
    return null;
  };
  const node = (target, name, img) => {
    const a = document.createElement('a');
    a.className = 'sm-node';
    a.href = `#${target.id}`;
    if (img) { const pic = img.cloneNode(); pic.alt = ''; pic.className = 'pw-inline'; a.append(pic); }
    a.append(Object.assign(document.createElement('span'), { textContent: name }));
    return a;
  };
  const nodes = (h, key) => [...(until(h, 'table')?.querySelectorAll('tbody tr') || [])].map((tr, i) => {
    tr.id = `skill-${key}-${i + 1}`;
    return node(tr, tr.children[0].textContent.trim(), tr.querySelector('img'));
  });
  const road = (h, key, name) => {
    const col = document.createElement('div');
    col.className = `sm-road ${key}`;
    const go = document.createElement('a');
    go.className = 'sm-go';
    go.href = `#${h.id}`;
    go.innerHTML = `<b>${name}</b>`;
    const note = box.querySelector(`p.${key}`);
    if (note) go.append(Object.assign(document.createElement('span'), { textContent: note.textContent }));
    col.append(go, ...nodes(h, key));
    return col;
  };
  const top = Object.assign(document.createElement('div'), { className: 'sm-top' });
  top.append(...nodes(first, 'first'));
  const pick = Object.assign(document.createElement('div'), { className: 'sm-pick', innerHTML: '<span>한 길만 고를 수 있어요</span>' });
  const roads = Object.assign(document.createElement('div'), { className: 'sm-roads' });
  roads.append(road(left, 'left', '왼쪽 길'), road(right, 'right', '오른쪽 길'));
  const end = Object.assign(document.createElement('div'), { className: 'sm-end' });
  end.append(node(last, last.textContent.replace(/^마지막 스킬\s*:?\s*/, '').trim(), until(last, 'img[data-pw-img]')));
  box.replaceChildren(top, pick, roads, end);
  box.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    const to = a && document.getElementById(decodeURIComponent(a.hash.slice(1)));
    if (!to || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    history.replaceState(history.state, '', a.hash);
    to.scrollIntoView({ block: to.tagName === 'TR' ? 'center' : 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    to.classList.add('pw-hit');
    setTimeout(() => to.classList.remove('pw-hit'), 2600);
  });
}

// ---- 이름 찾기 (띄어쓰기 · 대소문자 무시, 「ㄴㄹ」 처럼 초성만 써도 됨) ----
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const norm = (s) => (s || '').toLowerCase().replace(/\s+/g, '');
const chosung = (s) => [...s].map((ch) => { const c = ch.charCodeAt(0) - 0xAC00; return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch; }).join('');
// 다른 곳(목차 찾기 칸)에서 쓰는 이름 찾기: 띄어쓰기 · 대소문자 무시, 초성만 써도 됨
export function nameMatches(text, raw) { const q = norm(raw); return !q || textMatches(text || '', q); }
function textMatches(text, q) {
  const t = norm(text);
  return t.includes(q) || (/^[ㄱ-ㅎ]+$/.test(q) && chosung(t).includes(q));
}

// 인챈트 표가 있는 문서: 첫 표 위에 찾기 칸 — 이름 · 장비로 줄을 걸러 냄 (맞는 줄이 없는 표는 제목과 함께 숨김)
// 등급별 커스텀 인챈트 표면 찾기 칸 아래에 「장비별 등급」 칩: 장비마다 어느 등급에 몇 개 있는지 보여 주고, 누르면 그 장비로 거름
const TIERS = [['elite', '엘리트'], ['unique', '유니크'], ['legend', '레전더리']];
// 「방어구」 태그는 네 부위 모두에 붙는 인챈트 — 장비별로 셀 때는 부위마다 하나씩 셈
const EQUIP_GROUP = { 방어구: ['투구', '흉갑', '각반', '부츠'] };
function enchantFilter(container) {
  const tables = [...container.querySelectorAll('table.ench')];
  if (!tables.length) return;
  const pool = tables.every((t) => t.classList.contains('ench-pool'));
  const groups = tables.map((t) => {
    const wrap = t.closest('.table-wrap') || t;
    const head = wrap.previousElementSibling && /^H[2-4]$/.test(wrap.previousElementSibling.tagName) ? wrap.previousElementSibling : null;
    const tier = (TIERS.find(([k]) => t.classList.contains('tier-' + k)) || [''])[0];
    const rows = [...t.querySelectorAll('tbody tr')].map((tr) => {
      const name = tr.querySelector('.ench-name')?.textContent || tr.children[0]?.textContent || '';
      const equip = t.classList.contains('ench-pool') ? name.split(/\s*·\s*/) : [...new Set([...tr.querySelectorAll('.ench-tag')].flatMap((x) => EQUIP_GROUP[x.textContent] || [x.textContent]))];
      const picks = [...tr.querySelectorAll('.ench-pick')];
      const tags = [...equip, ...[...tr.querySelectorAll('.ench-tag')].map((x) => x.textContent)]; // 글자로 찾을 때는 「방어구」 그대로도
      return { tr, name, equip, tags, picks };
    });
    return { wrap, head, tier, rows };
  });

  const box = document.createElement('div');
  box.className = 'ench-filter';
  box.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'
    + `<input type="search" placeholder="${pool ? '장비 · 인챈트 찾기 (초성 OK: ㅎㅇ)' : '인챈트 · 장비 찾기 (초성 OK: ㄴㄹ)'}" aria-label="인챈트 찾기" autocomplete="off" enterkeyhint="search">`
    + '<span class="ench-count" aria-live="polite"></span>';
  const first = groups[0];
  (first.head || first.wrap).before(box);
  const input = box.querySelector('input'), count = box.querySelector('.ench-count');
  const empty = Object.assign(document.createElement('p'), { className: 'ench-empty', textContent: '찾는 인챈트가 없어요. 이름을 조금만 써 보세요.', hidden: true });

  // 장비별 등급 칩
  let equipSel = '';
  let bar = null;
  if (groups.some((g) => g.tier)) {
    const byEquip = new Map();
    groups.forEach((g) => g.rows.forEach((r) => r.equip.forEach((e) => {
      if (!byEquip.has(e)) byEquip.set(e, {});
      const c = byEquip.get(e);
      c[g.tier] = (c[g.tier] || 0) + 1;
    })));
    bar = document.createElement('div');
    bar.className = 'ench-equip';
    bar.innerHTML = `<div class="eq-head"><span>장비별 등급</span><span class="eq-legend">${TIERS.map(([k, n]) => `<i class="eq-dot ${k}"></i>${n}`).join('')}</span></div><div class="eq-list"></div>`;
    const list = bar.querySelector('.eq-list');
    // 맨 앞 「전체」: 장비 거르기를 풀고 모두 보기 (처음엔 눌린 상태)
    const all = document.createElement('button');
    all.type = 'button';
    all.className = 'eq-chip eq-all';
    all.dataset.equip = '';
    all.setAttribute('aria-pressed', 'true');
    all.append(Object.assign(document.createElement('span'), { className: 'eq-name', textContent: '전체' }));
    TIERS.forEach(([k]) => { const n = groups.filter((g) => g.tier === k).reduce((s, g) => s + g.rows.length, 0); if (n) all.append(Object.assign(document.createElement('span'), { className: 'eq-n ' + k, textContent: n })); });
    list.append(all);
    byEquip.forEach((c, e) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'eq-chip';
      b.dataset.equip = e;
      b.setAttribute('aria-pressed', 'false');
      b.title = TIERS.filter(([k]) => c[k]).map(([k, n]) => `${n} ${c[k]}개`).join(' · ');
      b.append(Object.assign(document.createElement('span'), { className: 'eq-name', textContent: e }));
      TIERS.forEach(([k]) => { if (c[k]) b.append(Object.assign(document.createElement('span'), { className: 'eq-n ' + k, textContent: c[k] })); });
      list.append(b);
    });
    list.addEventListener('click', (ev) => {
      const b = ev.target.closest('.eq-chip');
      if (!b) return;
      equipSel = b.dataset.equip && equipSel !== b.dataset.equip ? b.dataset.equip : '';
      list.querySelectorAll('.eq-chip').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.equip === equipSel)));
      run();
    });
    box.after(bar);
  }
  (bar || box).after(empty);

  const run = () => {
    const q = norm(input.value);
    let total = 0;
    groups.forEach((g) => {
      let n = 0;
      g.rows.forEach((r) => {
        const pickHit = r.picks.map((p) => !!q && textMatches(p.textContent, q));
        r.picks.forEach((p, i) => p.classList.toggle('hit', pickHit[i]));
        const ok = (!q || textMatches(r.name, q) || r.tags.some((e) => textMatches(e, q)) || pickHit.some(Boolean))
          && (!equipSel || r.equip.includes(equipSel));
        r.tr.hidden = !ok;
        if (ok) n++;
      });
      const filtering = !!q || !!equipSel;
      g.wrap.hidden = filtering && !n;
      if (g.head) g.head.hidden = filtering && !n;
      total += n;
    });
    count.textContent = q || equipSel ? `${total}개` : '';
    empty.hidden = !(q || equipSel) || total > 0;
  };
  input.addEventListener('input', run);
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape' && input.value) { input.value = ''; run(); } });
}

// 검색 결과에서 들어왔을 때: 검색어가 들어간 줄(인챈트 이름 먼저)로 스크롤하고 잠깐 강조
export function highlightTerm(container, term) {
  const words = [term, ...term.split(/\s+/)].map(norm).filter(Boolean);
  for (const q of words) {
    const byName = [...container.querySelectorAll('table.ench tbody tr')].find((tr) => textMatches(tr.querySelector('.ench-name')?.textContent || '', q));
    const el = byName || [...container.querySelectorAll('tbody tr, li, p, h2, h3, h4, blockquote')].find((x) => norm(x.textContent).includes(q));
    if (!el) continue;
    const folded = el.closest('details');
    if (folded) folded.open = true;
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    el.classList.add('pw-hit');
    setTimeout(() => el.classList.remove('pw-hit'), 2600);
    return true;
  }
  return false;
}

// 글 사이·표 칸 안에 들어간 그림(아이템 아이콘 등)은 "글줄 그림"으로 표시합니다.
//  - 불러오는 동안 큰 빈 상자 대신 작은 자리만 차지 (화면이 덜컹거리지 않게)
//  - 그림과 바로 뒤 이름이 서로 다른 줄로 갈라지지 않게 묶음
function markInlineImages(container) {
  container.querySelectorAll('img[data-pw-img]:not(.pw-inline):not(.pw-block)').forEach((img) => {
    const parent = img.parentElement;
    const hasText = parent && Array.from(parent.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!img.closest('td, th, li') && !hasText) { img.classList.add('pw-block'); return; }
    img.classList.add('pw-inline');
    const next = img.nextSibling;
    if (next && next.nodeType === 3) {
      const m = /^\s*\S+/.exec(next.textContent);
      if (m) {
        const rest = next.splitText(m[0].length);
        const pair = document.createElement('span');
        pair.className = 'pw-pair';
        parent.insertBefore(pair, img);
        pair.append(img, next);
        void rest;
      }
    }
  });
}

// images/{id} 를 읽어 <img data-pw-img> 에 src 를 넣습니다.
// 올린 그림은 바뀌지 않으므로(규칙상 수정 불가) 작은 그림은 브라우저에 보관해 다음부터 데이터베이스를 읽지 않습니다.
const imageCache = new Map();
const LS_PREFIX = 'pw_img_';
const LS_MAX = 64 * 1024; // 아이콘 같은 작은 그림만 보관
function cachedImage(id) {
  try { const v = localStorage.getItem(LS_PREFIX + id); return v ? JSON.parse(v) : null; } catch { return null; }
}
function keepImage(id, v) {
  if (!v || !v.data || v.data.length > LS_MAX) return;
  try { localStorage.setItem(LS_PREFIX + id, JSON.stringify(v)); } catch { /* 저장 공간이 차면 그냥 넘어감 */ }
}
export async function resolveImages(container) {
  markInlineImages(container);
  const imgs = Array.from(container.querySelectorAll('img[data-pw-img]:not([src])'));
  if (!imgs.length) return;
  let fb = null;
  const load = async (id) => {
    const hit = cachedImage(id);
    if (hit) return hit;
    fb ||= await import('./firebase.js');
    const s = await fb.getDoc(fb.doc(fb.db, 'images', id));
    if (!s.exists()) return null;
    const d = s.data();
    const v = { data: d.data, w: d.w || 0, h: d.h || 0 };
    if (d.kind === 'video') Object.assign(v, { kind: 'video', loop: !!d.loop, mime: d.mime, parts: d.parts || [], size: d.size || 0, dur: d.dur || 0 });
    keepImage(id, v);
    return v;
  };
  await Promise.all(imgs.map(async (img) => {
    const id = img.getAttribute('data-pw-img');
    if (!imageCache.has(id)) imageCache.set(id, load(id).catch(() => null));
    const v = await imageCache.get(id);
    if (v && v.kind === 'video') mountVideo(img, id, v);
    else if (v && v.data) {
      // 64px 이하(마인크래프트 아이템 아이콘 등)는 테두리·둥근 모서리 없이 또렷하게
      const small = (w) => w > 0 && w <= 64;
      if (small(v.w)) img.classList.add('pw-icon');
      else img.addEventListener('load', () => { if (small(img.naturalWidth)) img.classList.add('pw-icon'); }, { once: true });
      img.src = v.data;
    } else { img.classList.add('missing'); img.alt = img.alt || '이미지를 찾을 수 없습니다'; }
  }));
}
