// 문서용 그림 블록 — 글을 짧게 쓰고 그림과 섞기 위한 문법 (쓰는 법: README 「그림 블록」)
//   :::숫자 / :::카드 / :::조심 / :::오엑스 / :::그림 이름 / :::접기 (아이콘) 제목  …  :::
//   :::아이템  - (참치) 참치 | 8,000원 | 작은 글  … :::  ← 아이템 그림 칸
//   :::스킬지도  - 왼쪽 | 설명  - 오른쪽 | 설명  :::  ← 두 갈래 스킬 지도 (스킬은 아래 표에서 읽음, markdown.js skillMap)
//   :::버튼 [글자](주소)  ← 한 줄짜리
// 제목이나 목록 맨 앞의 (이름) 은 그림이 됩니다: 장면(SCENES) · 화면(SCREENS) · 바닐라 아이템(바닐라 Iron_Pickaxe) · 아이콘(illustrations.js) · 아이템(item-pictures.js) · O · X · 범위(범위 5x7 · 범위 2 · 범위 마름모 1) · 색 칸(초록 · 노랑 · 회색 · 주황 · 파랑)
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

// ---------- 화면 그림 (컴퓨터 · 게임 화면을 간단히 그린 것) ----------
const box = (x, y, w, h, fill, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${more}/>`;
const say = (x, y, text, size = 14, fill = '#26384a', anchor = 'start') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}">${esc(text)}</text>`;
const panel = (title, body) => box(6, 6, 228, 158, '#fff', ' rx="10" stroke="#b9cbd8" stroke-width="2"') + `<path d="M7 34V16a9 9 0 0 1 9-9h208a9 9 0 0 1 9 9v18z" fill="#dbe7ef"/>` + say(18, 26, title, 14) + '<path d="M214 16l9 9m0-9l-9 9" stroke="#6d8496" stroke-width="2.5" stroke-linecap="round"/>' + body;
const game = (body) => box(6, 6, 228, 158, '#5b4636', ' rx="10"') + '<path d="M6 46h228M6 86h228M6 126h228M46 6v158M86 6v158M126 6v158M166 6v158M206 6v158" stroke="#4d3a2c" stroke-width="2"/>' + body;
const field = (y, name, value) => say(22, y, name, 12.5, '#e8ddd2') + box(20, y + 6, 200, 26, '#1d1713', ' stroke="#cdbfb0" stroke-width="1.5"') + say(30, y + 24, value, 15, '#fff');
const press = (x, y, w, text, on = true) => box(x, y, w, 28, on ? '#4f9a4b' : '#8b8b8b', ' rx="4" stroke="#fff" stroke-opacity=".55" stroke-width="1.5"') + say(x + w / 2, y + 19, text, 14, '#fff', 'middle');
const keycap = (x, w, text) => box(x, 58, w, 56, '#b9cbd8', ' rx="10"') + box(x, 52, w, 54, '#fff', ' rx="10" stroke="#b9cbd8" stroke-width="2"') + say(x + w / 2, 86, text, 20, '#26384a', 'middle');
// 바닐라 인챈트 NPC와 말을 걸면 나오는 다섯 가지 (pick 번째를 고른 모습)
const NPC_ROWS = ['랜덤 뽑기', '부여 및 강화', '분해', '아이템 이름 변경', '특정 인챈트 제거'];
const npcPick = (pick) => box(6, 6, 228, 158, '#5b4636', ' rx="10"') + NPC_ROWS.map((t, i) => {
  const y = 14 + i * 29, on = i === pick - 1;
  return box(38, y, 188, 25, on ? '#ffe3a6' : '#fbf3df', ` rx="6" stroke="${on ? '#e39a1f' : '#cdb58c'}" stroke-width="${on ? 3 : 1.5}"`) + say(47, y + 18, `${i + 1}. ${t}`, 14, on ? '#5a3508' : '#8a765c');
}).join('') + `<path d="M14 ${20 + (pick - 1) * 29}l16 7-7 3-3 7z" fill="#fff" stroke="#26384a" stroke-width="1.5" stroke-linejoin="round"/>`;
const SCREENS = {
  '설치-버튼': ['Fabric 설치기에서 26.1.2를 고르고 프로필 생성을 체크한 그림', () => panel('Fabric 설치기', say(18, 60, '버전', 13) + box(56, 44, 166, 24, '#fff', ' stroke="#8fa6b5" stroke-width="1.5"') + say(64, 61, '26.1.2', 15) + box(56, 82, 18, 18, '#2c7fc0', ' rx="3"') + '<path d="M60 91l4 4 7-8" stroke="#fff" stroke-width="2.5" fill="none"/>' + say(82, 96, '프로필 생성', 14) + press(76, 118, 88, '설치'))],
  '플레이-버튼': ['런처에서 fabric-loader-26.1.2를 고르고 플레이를 누르는 그림', () => box(6, 6, 228, 158, '#2b2b2b', ' rx="10"') + '<path d="M6 92V16A10 10 0 0 1 16 6h208a10 10 0 0 1 10 10v76z" fill="#8cc4e8"/><path d="M6 92V66l30-16 34 20 44-32 40 28 30-14 50 24v16z" fill="#6aa84f"/>' + box(16, 104, 132, 28, '#444', ' rx="4" stroke="#ffd34d" stroke-width="2.5"') + say(24, 123, 'fabric-loader-26.1.2', 12, '#fff') + press(156, 104, 68, '플레이') + say(82, 151, '여기를 확인해요', 12, '#ffd34d', 'middle')],
  '실행-창': ['Win 키와 R 키를 누르고 %appdata%를 입력하는 그림', () => panel('실행', box(18, 46, 46, 32, '#fff', ' rx="6" stroke="#8fa6b5" stroke-width="2"') + say(41, 67, 'Win', 14, '#26384a', 'middle') + say(74, 68, '+', 16, '#26384a', 'middle') + box(84, 46, 32, 32, '#fff', ' rx="6" stroke="#8fa6b5" stroke-width="2"') + say(100, 67, 'R', 14, '#26384a', 'middle') + box(18, 90, 204, 26, '#fff', ' stroke="#2c7fc0" stroke-width="2"') + say(28, 108, '%appdata%', 15) + press(150, 126, 72, '확인'))],
  '모드-폴더': ['.minecraft 폴더 안의 mods 폴더에 모드 파일을 넣는 그림', () => panel('.minecraft  ›  mods', '<path d="M24 66a6 6 0 0 1 6-6h24l8 9h38a6 6 0 0 1 6 6v46a6 6 0 0 1-6 6H30a6 6 0 0 1-6-6z" fill="#ffd77a" stroke="#dba93c" stroke-width="2"/>' + say(65, 108, 'mods', 16, '#7a5714', 'middle') + '<path d="M140 94h-20m0 0l8-8m-8 8l8 8" stroke="#2c7fc0" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M156 58h32l16 16v52h-48z" fill="#fff" stroke="#8fa6b5" stroke-width="2"/><path d="M188 58v16h16" fill="none" stroke="#8fa6b5" stroke-width="2"/>' + say(180, 104, '.jar', 15, '#26384a', 'middle') + say(120, 151, '압축을 풀지 말고 그대로', 13, '#4a6478', 'middle'))],
  '서버-추가': ['서버 이름에 펭귄서버, 서버 주소에 penguins.kr을 적은 그림', () => game(field(28, '서버 이름', '펭귄서버') + field(80, '서버 주소', 'penguins.kr') + press(70, 128, 100, '완료'))],
  '서버-접속': ['서버 목록에서 펭귄서버를 고르고 서버 접속을 누르는 그림', () => game(box(18, 26, 204, 58, '#1d1713', ' stroke="#fff" stroke-width="2"') + illustration('penguin').replace('width="64" height="64"', 'x="24" y="32" width="46" height="46"') + say(78, 51, '펭귄서버', 16, '#fff') + say(78, 71, 'penguins.kr', 12.5, '#c9bdb0') + press(60, 108, 120, '서버 접속'))],
  '받기-유지': ['다운로드 목록에서 점 세 개를 누르고 유지를 고르는 그림', () => panel('다운로드', box(14, 42, 212, 44, '#eef3f6', ' rx="6"') + '<path d="M26 52l8-3 8 3v9c0 6-4 9-8 11-4-2-8-5-8-11z" fill="none" stroke="#b07a1e" stroke-width="2"/>' + say(50, 60, 'PenguinServer-', 12.5) + say(50, 76, 'Launcher-setup.exe', 12.5) + box(190, 50, 28, 26, '#fff', ' rx="5" stroke="#e0a63e" stroke-width="2.5"') + '<g fill="#26384a"><circle cx="198" cy="63" r="2"/><circle cx="204" cy="63" r="2"/><circle cx="210" cy="63" r="2"/></g>' + box(112, 92, 108, 64, '#fff', ' rx="6" stroke="#b9cbd8" stroke-width="1.5"') + say(124, 112, '삭제', 13.5) + box(116, 120, 100, 30, '#ffe9b8', ' rx="5" stroke="#e0a63e" stroke-width="2.5"') + say(124, 140, '유지', 15))],
  '받기-계속': ['삭제 옆 화살표를 누르고 그래도 계속을 고르는 그림', () => box(6, 6, 228, 158, '#fff', ' rx="10" stroke="#b9cbd8" stroke-width="2"') + say(20, 34, '열기 전에 신뢰할 수', 14.5) + say(20, 54, '있는지 확인합니다.', 14.5) + box(64, 74, 58, 30, '#fff', ' rx="6" stroke="#8fa6b5" stroke-width="1.5"') + say(93, 94, '취소', 13.5, '#26384a', 'middle') + box(130, 74, 90, 30, '#b8607c', ' rx="6"') + say(143, 94, '삭제', 13.5, '#fff') + '<circle cx="203" cy="89" r="12" fill="none" stroke="#ffd34d" stroke-width="2.5"/><path d="M198 87l5 5 5-5" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' + box(112, 114, 108, 36, '#ffe9b8', ' rx="6" stroke="#e0a63e" stroke-width="2.5"') + say(166, 137, '그래도 계속', 15, '#26384a', 'middle')],
  '인챈트-NPC': ['책장 앞에 서 있는 바닐라 인챈트 NPC 그림', () => box(6, 6, 228, 158, '#8a6238', ' rx="10"')
    + [0, 1, 2].map((r) => box(14, 44 + r * 34, 212, 28, '#5d3f22') + Array.from({ length: 21 }, (x, i) => box(17 + i * 10, 48 + r * 34 + (i % 3) * 2, 8, 24 - (i % 3) * 2, ['#b5473c', '#3f6fa8', '#5d8f3f', '#8a4fa0', '#d9a13b'][(i * 2 + r) % 5])).join('')).join('')
    + box(104, 98, 32, 44, '#8fa58f') + box(107, 142, 12, 20, '#7d927d') + box(121, 142, 12, 20, '#7d927d') + box(105, 66, 30, 32, '#d9a173') + box(102, 58, 36, 14, '#3c4448') + box(111, 82, 5, 5, '#3a2a20') + box(124, 82, 5, 5, '#3a2a20') + '<path d="M96 116l24 7 24-7v16l-24 7-24-7z" fill="#f4e6c4" stroke="#7a5a35" stroke-width="2" stroke-linejoin="round"/><path d="M120 123v16" stroke="#7a5a35" stroke-width="2"/>'
    + box(42, 14, 156, 26, '#26384a', ' rx="6"') + box(47, 18, 38, 18, '#c8643c', ' rx="4"') + say(66, 32, 'NPC', 13, '#fff', 'middle') + say(92, 32, '바닐라 인챈트', 14, '#fff')],
  '인챈트-1': ['바닐라 인챈트 NPC 메뉴에서 1번을 고른 그림', () => npcPick(1)],
  '인챈트-2': ['바닐라 인챈트 NPC 메뉴에서 2번을 고른 그림', () => npcPick(2)],
  '인챈트-3': ['바닐라 인챈트 NPC 메뉴에서 3번을 고른 그림', () => npcPick(3)],
  '인챈트-4': ['바닐라 인챈트 NPC 메뉴에서 4번을 고른 그림', () => npcPick(4)],
  '인챈트-5': ['바닐라 인챈트 NPC 메뉴에서 5번을 고른 그림', () => npcPick(5)],
  '메뉴-키': ['Shift 키와 F 키 그림', () => keycap(28, 98, 'Shift') + say(142, 88, '+', 24, '#6d8496', 'middle') + keycap(158, 54, 'F')],
};

const SWATCH = { 초록: 'own', 노랑: 'next', 회색: 'no', 주황: 'other', 파랑: 'wet' };
const OX = { O: ['가능', 'M5 12l5 5L20 7'], X: ['불가능', 'M6 6l12 12M18 6L6 18'] };
const itemImage = (name) => `<span class="wb-ico wb-item"><img src="${ROOT}assets/images/items/${encodeURIComponent(name)}.png" alt="" width="32" height="32" loading="lazy"></span>`;
// 글 · 표 안의 {참치} → 그림과 이름을 한 덩어리로 (줄이 바뀌어도 둘이 갈라지지 않음). 목록에 없는 이름은 그대로 둠
export const itemNames = (text) => text.replace(/\{([^{}\n]{1,20})\}/g, (all, name) => (ITEMS.has(name.trim()) ? `<span class="wb-name">${itemImage(name.trim())}${esc(name.trim())}</span>` : all));
// 「범위 5x7」 = 5×7칸, 「범위 2」 = 가운데에서 2블록씩(정사각형), 「범위 마름모 1」 = 마름모. 크기를 견줄 수 있게 모두 13×13 밭 위에 그림
// 「범위 13x7 스프링클러」 = 13×7칸이고 가운데 칸이 스프링클러
const FIELD = 13;
function rangePicture(name) {
  const m = name.match(/^범위 (?:(\d{1,2})[x×](\d{1,2})( 스프링클러)?|(마름모 )?([1-4]))$/);
  if (!m || [m[1], m[2]].some((n) => n && (n < 1 || n > FIELD))) return '';
  const mid = (FIELD - 1) / 2, reach = Number(m[5]);
  const wet = (x, y) => {
    const dx = Math.abs(x - mid), dy = Math.abs(y - mid);
    if (m[1]) return dx <= (m[1] - 1) / 2 && dy <= (m[2] - 1) / 2;
    return m[4] ? dx + dy <= reach : Math.max(dx, dy) <= reach;
  };
  const cells = Array.from({ length: FIELD * FIELD }, (_, i) => {
    const x = i % FIELD, y = Math.floor(i / FIELD), kind = (!m[1] || m[3]) && x === mid && y === mid ? 'mid' : wet(x, y) ? 'wet' : 'dry';
    return `<rect class="${kind}" x="${x * 10 + 1}" y="${y * 10 + 1}" width="8" height="8" rx="1.5"/>`;
  }).join('');
  const label = m[1] ? `${m[3] ? '스프링클러 둘레 ' : ''}${m[1]}×${m[2]}칸에 물을 주는 그림` : `가운데에서 ${reach}블록까지 ${m[4] ? '마름모' : '정사각형'} 모양으로 물을 주는 그림`;
  return `<svg class="wb-range" role="img" aria-label="${label}" viewBox="0 0 ${FIELD * 10} ${FIELD * 10}">${cells}</svg>`;
}
function picture(name) {
  if (SCENES[name]) return scene(SCENES[name]);
  if (SCREENS[name]) return `<svg class="wb-scene" role="img" aria-label="${esc(SCREENS[name][0])}" viewBox="0 0 240 170">${SCREENS[name][1]()}</svg>`;
  const vanilla = name.match(/^바닐라 (\w+)$/);
  if (vanilla) return `<span class="wb-ico wb-item"><img src="https://minecraft.wiki/images/Invicon_${vanilla[1]}.png" alt="" width="32" height="32" loading="lazy"></span>`;
  if (name.startsWith('범위 ')) return rangePicture(name);
  if (OX[name]) return `<svg class="wb-ox ${name === 'O' ? 'yes' : 'no'}" role="img" aria-label="${OX[name][0]}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="${OX[name][1]}"/></svg>`;
  if (SWATCH[name]) return `<span class="wb-swatch ${SWATCH[name]}"></span>`;
  if (ITEMS.has(name)) return itemImage(name);
  return ICONS.has(name) ? `<span class="wb-ico">${illustration(name)}</span>` : '';
}
// 「(이름) 글」 → [그림, 글]. 모르는 이름이면 괄호까지 글로 둠
function lead(text) {
  const m = text.match(/^\(([^()]{1,40})\)\s*(.*)$/);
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
    // 안에 「### (그림) 제목」 줄이 있으면 그 줄부터 카드로 (블록 안에 블록은 못 쓰므로)
    const at = body.split('\n').findIndex((l) => /^#{1,6}\s/.test(l) && lead(l.replace(/^#+\s+/, '').trim())[0]);
    const text = at < 0 ? body : body.split('\n').slice(0, at).join('\n');
    const inner = md.block(text) + (at < 0 ? '' : RENDER.카드('', body.split('\n').slice(at).join('\n'), md));
    return `<details class="wb-more"><summary>${pic}<span>${md.inline(title)}</span></summary><div class="wb-in">${inner}</div></details>`;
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
