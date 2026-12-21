// 상단 메뉴의 두 펼침 (관리 → 상단 메뉴에서 정함)
//  - 「서버 가이드」: guide — 규칙 · 접속 방법 · 명령어처럼 바로 가는 링크 [{ id, name, icon, href }]
//    href 는 사이트 안 주소(guide.html?p=rules · commands.html …) 또는 https:// 바깥 주소
//  - 「컨텐츠」: groups — 대분류
//  - 메뉴 줄 순서: nav ['help', 'guide', 'patch', 'prices', 'events']
// settings/menu: { nav: [...], guide: [...], groups: [{ id, name, desc, icon, sectionIds: [최상위 섹션 id…] }], updatedAt, updatedBy }
//  - 대분류마다 최상위 섹션을 묶습니다. 섹션 하나는 대분류 하나에만 들어갑니다.
//  - 어느 대분류에도 없는 섹션은 「전체 보기」(guide.html?c=all)에만 보입니다.
//  - 대분류가 하나도 없으면 컨텐츠 화면은 예전처럼 전체 목차를 보여 줍니다.
//  - 한 번도 저장하지 않았으면 DEFAULT_MENU 를 씁니다.
// 머리글 · 바닥글이 기다리지 않고 바로 그리도록 마지막 값을 브라우저에 기억해 둡니다.

const MENU_KEY = 'pw_menu';

// 관리 → 컨텐츠 메뉴에서 한 번도 저장하지 않았을 때 쓰는 기본 펼침 메뉴 (섹션 id 는 문서 관리의 섹션)
// 저장하면 settings/menu 값이 이것을 대신합니다.
export const DEFAULT_MENU = {
  // 서버 가이드: 처음 시작하기 · 규칙 · 명령어 · 편의기능 · 후원 (섹션은 guide.html?s=섹션id → 그 섹션 첫 문서)
  guide: [
    { id: 'start', name: '처음 시작하기', icon: 'sapling', href: 'guide.html?s=n8CeWuuJPcfED0TAXTlK' },
    { id: 'rules', name: '펭귄법전', icon: 'law', href: 'guide.html?p=rules' },
    { id: 'cmd', name: '명령어', icon: 'chat', href: 'commands.html' },
    { id: 'conv', name: '편의기능', icon: 'compass', href: 'guide.html?s=EOFDkEaeokWjeehrpY0F' },
    { id: 'vip', name: '후원', icon: 'gem', href: 'guide.html?s=4A8rfi3Kvu4lINCvdLka' },
  ],
  // 컨텐츠: 나머지 섹션을 하나씩, 이름은 한 단어로 (메뉴 · 목차 머리 · 카드에 이 이름이 보임)
  groups: [
    { id: 'job', name: '직업', icon: 'pickaxe', sectionIds: ['Qo6OBVEuGHhITTXg8IwD'] },
    { id: 'town', name: '마을', icon: 'house', sectionIds: ['Rjhl1TKsZUu3nmlFhXwP'] },
    { id: 'pet', name: '펫', icon: 'heart', sectionIds: ['gmrIhUUToG5j5xwUxdX1'] },
    { id: 'explore', name: '탐험', icon: 'map', sectionIds: ['xz1JCVHQtaLokism6uw5'] },
    { id: 'rpg', name: 'RPG', icon: 'adventure', sectionIds: ['CofUy2plJgNJ3XcZbJKE'] },
    { id: 'enchant', name: '인챈트', icon: 'potion', sectionIds: ['MvOCe1xOofckmoM9GTZ8'] },
    { id: 'fun', name: '즐길거리', icon: 'trophy', sectionIds: ['OlP6DENeVIGy27ShrmDi'] },
    { id: 'deco', name: '꾸미기', icon: 'palette', sectionIds: ['2OqIywZjkaHQleJqVC09'] },
  ],
};

// 상단 메뉴 줄의 순서 (관리 → 상단 메뉴 「메뉴 순서」). 저장된 순서에 없는 메뉴는 이 순서대로 뒤에 붙습니다
export const NAV_ITEMS = [['help', '서버 가이드'], ['guide', '컨텐츠'], ['patch', '패치노트'], ['prices', '시세'], ['events', '이벤트']];
export function navOrder(saved) {
  const keys = NAV_ITEMS.map(([k]) => k);
  const out = (Array.isArray(saved) ? saved : []).map(String).filter((k, i, a) => keys.includes(k) && a.indexOf(k) === i);
  return out.concat(keys.filter((k) => !out.includes(k)));
}

// 사이트 안 페이지(이름.html?…) 이거나 http(s) 주소만
export const safeMenuHref = (h) => {
  const s = String(h || '').trim();
  return /^https?:\/\/[^\s"'<>]+$/i.test(s) || /^[\w-]+\.html(\?[^\s"'<>]*)?(#[^\s"'<>]*)?$/.test(s) ? s : '';
};
const clean = (m) => ({
  nav: navOrder(m?.nav),
  // 저장된 값에 guide 가 아직 없으면(예전 저장) 기본 가이드 메뉴
  guide: (Array.isArray(m?.guide) ? m.guide : DEFAULT_MENU.guide)
    .map((x) => ({ id: String(x?.id || ''), name: String(x?.name || ''), icon: String(x?.icon || ''), href: safeMenuHref(x?.href) }))
    .filter((x) => x.id && x.name && x.href),
  groups: (Array.isArray(m?.groups) ? m.groups : [])
    .filter((g) => g && g.id && g.name)
    .map((g) => ({ id: String(g.id), name: String(g.name), desc: String(g.desc || ''), icon: String(g.icon || ''), sectionIds: Array.isArray(g.sectionIds) ? g.sectionIds.map(String) : [] })),
});

export function cachedMenu() {
  try { const c = JSON.parse(localStorage.getItem(MENU_KEY) || 'null'); return clean(c || DEFAULT_MENU); } catch { return clean(DEFAULT_MENU); }
}

let menuPromise = null;
export function loadMenu() {
  if (!menuPromise) {
    menuPromise = import('./firebase.js')
      .then(({ db, doc, getDoc }) => getDoc(doc(db, 'settings', 'menu')))
      .then((snap) => {
        const m = clean(snap.exists() ? snap.data() : DEFAULT_MENU);
        try { localStorage.setItem(MENU_KEY, JSON.stringify(m)); } catch {}
        return m;
      });
    menuPromise.catch(() => { menuPromise = null; });
  }
  return menuPromise;
}
export function rememberMenu(m) {
  const c = clean(m);
  try { localStorage.setItem(MENU_KEY, JSON.stringify(c)); } catch {}
  menuPromise = Promise.resolve(c);
  return c;
}

// 섹션(하위 섹션이면 그 상위)이 든 대분류
export function groupOfSection(groups, sections, sectionId) {
  if (!sectionId) return null;
  const s = sections.find((x) => x.id === sectionId);
  const topId = s && s.parentId && sections.some((t) => t.id === s.parentId) ? s.parentId : sectionId;
  return groups.find((g) => g.sectionIds.includes(topId)) || null;
}

export function newGroupId() {
  return 'g' + Math.random().toString(36).slice(2, 8);
}
