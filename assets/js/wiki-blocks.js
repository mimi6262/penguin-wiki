// 문서용 그림 블록 — 글을 짧게 쓰고 그림과 섞기 위한 문법 (쓰는 법: README 「그림 블록」)
//   :::숫자 / :::카드 / :::조심 / :::오엑스 / :::그림 이름 / :::접기 (아이콘) 제목  …  :::
//   :::아이템  - (참치) 참치 | 8,000원 | 작은 글  … :::  ← 아이템 그림 칸
//   :::스킬지도  - 왼쪽 | 설명  - 오른쪽 | 설명  :::  ← 두 갈래 스킬 지도 (스킬은 아래 표에서 읽음, markdown.js skillMap)
//   :::버튼 [글자](주소)  ← 한 줄짜리
// 제목이나 목록 맨 앞의 (이름) 은 그림이 됩니다: 장면(SCENES) · 아이콘(illustrations.js) · 아이템(item-pictures.js) · O · X · 범위(범위 5x7 · 범위 2 · 범위 마름모 1) · 색 칸(초록 · 노랑 · 회색 · 주황 · 파랑)
import { esc, ROOT } from './ui.js';
import { illustration, ICON_CHOICES } from './illustrations.js';
import { ITEM_PICTURES } from './item-pictures.js';

const ICONS = new Set(ICON_CHOICES.map(([key]) => key));
const ITEMS = new Set(Object.values(ITEM_PICTURES).flat());

// ---------- 장면 그림 (블록 땅) ----------
const LAND = { // 윗면, 테두리, 왼쪽 옆면, 오른쪽 옆면
  own: ['#a9d98f', '#7fb466', '#c39a72', '#a57f5a'], next: ['#ffe08a', '#e0a63e', '#d9b06f', '#bd9150'],
  no: ['#e3e9ee', '#c3ced7', '#cfd8df', '#b9c5ce'], other: ['#f6bfa4', '#dc8f6c', '#cf9a7f', '#b37f66'], gap: ['#f3f6f8', '#a9b8c4'],
};
const MARK = { O: ['#2c7a4b', 'M-7 0l5 6 10-12'], X: ['#c2483b', 'M-7-7 7 7M7-7-7 7'], '+': ['#8a5c18', 'M-8 0H8M0-8V8'] };
// land: [가로칸, 세로칸, 종류], on: [그림, 가로칸, 세로칸, 크기]
const one = (on, label) => ({ w: 240, h: 170, tile: 120, x: 120, y: 70, land: [[0, 0, 'own']], on, label });
const SCENES = {
  '땅-만들기': one([['house', 0, 0, 84]], '땅 한 칸 위에 집이 있는 그림'),
  '땅-넓히기': { w: 240, h: 170, tile: 74, x: 120, y: 46, land: [[0, 0, 'own'], [1, 0, 'own'], [0, 1, 'own'], [1, 1, 'next']], on: [['house', 0, 0, 52], ['sapling', 1, 0, 40], ['+', 1, 1]], label: '땅 세 칸 옆에 새 땅 한 칸을 더하는 그림' },
  '친구-초대': one([['penguin', -0.2, 0.2, 66], ['penguin', 0.25, -0.2, 66]], '펭귄 두 마리가 같은 땅에 있는 그림'),
  '역할': one([['crown', -0.24, 0.1, 56], ['key', 0.28, -0.12, 56]], '왕관과 열쇠 그림'),
  '땅-규칙': { w: 420, h: 250, tile: 100, x: 170, y: 72, land: [[0, 0, 'own'], [1, 0, 'own'], [0, 1, 'own'], [1, 1, 'next'], [0, 2, 'next'], [2, 0, 'next'], [3, 0, 'gap'], [3, 1, 'gap'], [4, 0, 'other'], [4, 1, 'other'], [2, 3, 'no']], on: [['house', 0, 0, 70], ['sapling', 1, 0, 52], ['O', 1, 1], ['O', 0, 2], ['O', 2, 0], ['X', 3, 0], ['X', 2, 3], ['house', 4, 0, 70]], label: '내 마을에 붙은 땅은 넓힐 수 있고, 떨어진 땅과 다른 마을 바로 옆은 안 된다는 그림' },
};
function scene({ w, h, tile, x: ox, y: oy, land, on, label }) {
  const at = (c, r) => [ox + (c - r) * tile / 2, oy + (c + r) * tile / 4];
  const poly = (pts, fill, more = '') => `<polygon points="${pts.map((p) => p.map((n) => Math.round(n * 10) / 10).join(',')).join(' ')}" fill="${fill}"${more}/>`;
  const half = tile / 2, low = tile / 4, deep = tile / 5;
  const ground = [...land].sort((a, b) => a[0] + a[1] - b[0] - b[1]).map(([c, r, kind]) => {
    const [x, y] = at(c, r), [top, line, left, right] = LAND[kind];
    return (left ? poly([[x - half, y], [x, y + low], [x, y + low + deep], [x - half, y + deep]], left) + poly([[x + half, y], [x, y + low], [x, y + low + deep], [x + half, y + deep]], right) : '')
      + poly([[x, y - low], [x + half, y], [x, y + low], [x - half, y]], top, ` stroke="${line}" stroke-width="2"${left ? '' : ' stroke-dasharray="6 5"'}`);
  }).join('');
  const things = on.map(([k, c, r, size]) => {
    const [x, y] = at(c, r);
    if (MARK[k]) return `<g transform="translate(${x} ${y})"><circle r="16" fill="${MARK[k][0]}"/><path d="${MARK[k][1]}" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    return illustration(k).replace('width="64" height="64"', `x="${x - size / 2}" y="${y - size * 0.86}" width="${size}" height="${size}"`);
  }).join('');
  return `<svg class="wb-scene" role="img" aria-label="${esc(label)}" viewBox="0 0 ${w} ${h}">${ground}${things}</svg>`;
}

const SWATCH = { 초록: 'own', 노랑: 'next', 회색: 'no', 주황: 'other', 파랑: 'wet' };
const OX = { O: ['가능', 'M5 12l5 5L20 7'], X: ['불가능', 'M6 6l12 12M18 6L6 18'] };
const itemImage = (name) => `<span class="wb-ico wb-item"><img src="${ROOT}assets/images/items/${encodeURIComponent(name)}.png" alt="" width="32" height="32" loading="lazy"></span>`;
// 글 · 표 안의 {참치} → 그림과 이름을 한 덩어리로 (줄이 바뀌어도 둘이 갈라지지 않음). 목록에 없는 이름은 그대로 둠
export const itemNames = (text) => text.replace(/\{([^{}\n]{1,20})\}/g, (all, name) => (ITEMS.has(name.trim()) ? `<span class="wb-name">${itemImage(name.trim())}${esc(name.trim())}</span>` : all));
// 「범위 5x7」 = 5×7칸, 「범위 2」 = 가운데에서 2블록씩(정사각형), 「범위 마름모 1」 = 마름모. 크기를 견줄 수 있게 모두 9×9 밭 위에 그림
const FIELD = 9;
function rangePicture(name) {
  const m = name.match(/^범위 (?:([1-9])[x×]([1-9])|(마름모 )?([1-4]))$/);
  if (!m) return '';
  const mid = (FIELD - 1) / 2, reach = Number(m[4]);
  const wet = (x, y) => {
    const dx = Math.abs(x - mid), dy = Math.abs(y - mid);
    if (m[1]) return dx <= (m[1] - 1) / 2 && dy <= (m[2] - 1) / 2;
    return m[3] ? dx + dy <= reach : Math.max(dx, dy) <= reach;
  };
  const cells = Array.from({ length: FIELD * FIELD }, (_, i) => {
    const x = i % FIELD, y = Math.floor(i / FIELD), kind = !m[1] && x === mid && y === mid ? 'mid' : wet(x, y) ? 'wet' : 'dry';
    return `<rect class="${kind}" x="${x * 10 + 1}" y="${y * 10 + 1}" width="8" height="8" rx="1.5"/>`;
  }).join('');
  const label = m[1] ? `${m[1]}×${m[2]}칸에 물을 주는 그림` : `가운데에서 ${reach}블록까지 ${m[3] ? '마름모' : '정사각형'} 모양으로 물을 주는 그림`;
  return `<svg class="wb-range" role="img" aria-label="${label}" viewBox="0 0 ${FIELD * 10} ${FIELD * 10}">${cells}</svg>`;
}
function picture(name) {
  if (SCENES[name]) return scene(SCENES[name]);
  if (name.startsWith('범위 ')) return rangePicture(name);
  if (OX[name]) return `<svg class="wb-ox ${name === 'O' ? 'yes' : 'no'}" role="img" aria-label="${OX[name][0]}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="${OX[name][1]}"/></svg>`;
  if (SWATCH[name]) return `<span class="wb-swatch ${SWATCH[name]}"></span>`;
  if (ITEMS.has(name)) return itemImage(name);
  return ICONS.has(name) ? `<span class="wb-ico">${illustration(name)}</span>` : '';
}
// 「(이름) 글」 → [그림, 글]. 모르는 이름이면 괄호까지 글로 둠
function lead(text) {
  const m = text.match(/^\(([^()]{1,20})\)\s*(.*)$/);
  const pic = m && picture(m[1].trim());
  return pic ? [pic, m[2]] : ['', text];
}

const listItems = (body) => body.split('\n').map((l) => l.match(/^\s*[-*]\s+(.+)$/)).filter(Boolean).map((m) => m[1].trim());
// 제목 줄(#)마다 한 장
function cards(body) {
  const out = [];
  body.split('\n').forEach((l) => {
    const m = l.match(/^#{1,6}\s+(.+)$/);
    if (m) out.push({ title: m[1].trim(), body: [] });
    else if (out.length) out[out.length - 1].body.push(l);
  });
  return out;
}

const RENDER = {
  숫자: (arg, body, md) => `<div class="wb-facts">${listItems(body).map((t) => {
    const [pic, rest] = lead(t), [name, ...value] = rest.split('|');
    return `<div class="wb-fact">${pic}<div><span>${md.inline(name.trim())}</span><b>${md.inline(value.join('|').trim())}</b></div></div>`;
  }).join('')}</div>`,
  아이템: (arg, body, md) => `<div class="wb-items">${listItems(body).map((t) => {
    const [pic, rest] = lead(t), [name, value = '', note = ''] = rest.split('|').map((x) => x.trim());
    return `<div class="wb-it">${pic}<span class="n">${md.inline(name)}</span>${value ? `<b>${md.inline(value)}</b>` : ''}${note ? `<small>${md.inline(note)}</small>` : ''}</div>`;
  }).join('')}</div>`,
  카드: (arg, body, md) => `<div class="wb-cards">${cards(body).map((c) => {
    const [pic, title] = lead(c.title);
    return `<div class="wb-card">${pic ? `<div class="wb-pic">${pic}</div>` : ''}<div class="wb-body"><div class="wb-title">${md.inline(title)}</div>${md.block(c.body.join('\n'))}</div></div>`;
  }).join('')}</div>`,
  조심: (arg, body, md) => `<div class="wb-warns">${cards(body).map((c) => {
    const [pic, title] = lead(c.title);
    return `<div class="wb-warn">${pic}<div><div class="wb-title">${md.inline(title)}</div>${md.block(c.body.join('\n'))}</div></div>`;
  }).join('')}</div>`,
  오엑스: (arg, body, md) => `<div class="wb-oxs">${keyLines(body, md)}</div>`,
  그림: (arg, body, md) => `<div class="wb-figure"><div class="wb-pic">${picture(arg)}</div><div class="wb-keys">${keyLines(body, md)}</div></div>`,
  스킬지도: (arg, body, md) => `<div class="skill-map">${listItems(body).map((t) => {
    const [side, ...note] = t.split('|');
    return `<p class="${side.trim() === '왼쪽' ? 'left' : 'right'}">${md.inline(note.join('|').trim())}</p>`;
  }).join('')}</div>`,
  접기: (arg, body, md) => {
    const [pic, title] = lead(arg);
    return `<details class="wb-more"><summary>${pic}<span>${md.inline(title)}</span></summary><div class="wb-in">${md.block(body)}</div></details>`;
  },
};
const keyLines = (body, md) => listItems(body).map((t) => { const [pic, rest] = lead(t); return `<div class="wb-key">${pic}<span>${md.inline(rest)}</span></div>`; }).join('');

function button(arg) {
  const m = arg.match(/^\[([^\]]+)\]\(((?:https:\/\/|[\w-]+\.html)[^\s)"<>]*)\)$/);
  if (!m) return '';
  const out = /^https:/.test(m[2]);
  return `<p class="wb-go"><a class="btn primary" href="${esc(out ? m[2] : ROOT + m[2])}">${esc(m[1])}</a></p>`;
}

// 본문에서 블록을 떼어 자리표로 바꿈. 코드 블록(```) 안과 닫지 않은 블록은 그대로 둠
export function takeBlocks(source, md) {
  const lines = (source || '').split('\n'), out = [], blocks = [];
  const put = (html) => out.push('', `<div data-wb="${blocks.push(html) - 1}"></div>`, '');
  let fence = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*(```|~~~)/.test(lines[i])) fence = !fence;
    const m = !fence && lines[i].match(/^:::\s*(\S+)\s*(.*)$/);
    const arg = m ? m[2].trim() : '';
    if (m && m[1] === '버튼' && button(arg)) { put(button(arg)); continue; }
    const end = m && RENDER[m[1]] ? lines.findIndex((l, k) => k > i && /^:::\s*$/.test(l)) : -1;
    if (end < 0) { out.push(lines[i]); continue; }
    put(RENDER[m[1]](arg, lines.slice(i + 1, end).join('\n'), md));
    i = end;
  }
  return { text: out.join('\n'), restore: (html) => html.replace(/<div data-wb="(\d+)"><\/div>/g, (all, n) => blocks[n] ?? '') };
}

// 검색처럼 글자만 쓰는 곳: 블록 표시와 그림 이름을 뺌
export const stripBlocks = (source) => (source || '')
  .replace(/^:::버튼.*$/gm, '')
  .replace(/^:::그림.*$/gm, '')
  .replace(/^:::[ \t]*\S*[ \t]*/gm, '')
  .replace(/\{([^{}\n]{1,20})\}/g, (all, name) => (ITEMS.has(name.trim()) ? name.trim() : all))
  .replace(/^(\s*(?:[-*]|#{1,6})?\s*)\(([^()\n]{1,20})\)\s*/gm, (all, head, name) => (picture(name.trim()) ? head : all));
