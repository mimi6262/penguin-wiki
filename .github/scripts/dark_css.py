"""다크 모드 자동 색 (assets/css/site.css 안 「다크 모드: 자동 변환」 묶음을 다시 만듭니다)

site.css 는 여러 번 덧칠된 파일이라 #fff 같은 밝은 색이 곳곳에 직접 박혀 있습니다.
이 스크립트는 「2026-12 정리」 표시 앞까지의 규칙에서 색이 든 줄만 골라
html[data-theme="dark"] 를 앞에 붙이고 색을 어둡게(글자는 밝게) 바꾼 규칙을 만들어,
파일 안 AUTO-DARK 표시 사이에 넣습니다. 그 뒤에 손으로 쓴 다크 규칙이 이깁니다.

예전 색을 고친 뒤에는 한 번 다시 돌려 주세요:  python .github/scripts/dark_css.py
"""
import colorsys
import pathlib
import re

CSS = pathlib.Path(__file__).resolve().parents[2] / 'assets' / 'css' / 'site.css'
STOP = '2026-12 정리'
BEGIN = '/* AUTO-DARK BEGIN'
END = '/* AUTO-DARK END */'
PRE = 'html[data-theme="dark"]'

COLOR_RE = re.compile(r'#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)')
PROPS_BG = ('background', 'background-color', 'background-image')
PROPS_LINE = ('border', 'border-color', 'border-top', 'border-bottom', 'border-left', 'border-right',
              'border-top-color', 'border-bottom-color', 'border-left-color', 'border-right-color', 'outline', 'outline-color')
PROPS_SHADOW = ('box-shadow',)
PROPS_TEXT = ('color', 'text-decoration-color', 'caret-color')


def parse_color(s):
    s = s.strip()
    if s.startswith('#'):
        h = s[1:]
        if len(h) in (3, 4):
            h = ''.join(c * 2 for c in h)
        r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
        a = int(h[6:8], 16) / 255 if len(h) == 8 else 1.0
        return r, g, b, a
    nums = [float(x) for x in re.findall(r'[\d.]+', s)]
    r, g, b = nums[:3]
    a = nums[3] if len(nums) > 3 else 1.0
    return r, g, b, a


def fmt(r, g, b, a):
    r, g, b = (max(0, min(255, round(x))) for x in (r, g, b))
    return f'#{r:02x}{g:02x}{b:02x}' + ('' if a >= 0.999 else f'{round(a * 255):02x}')


def transform(c, kind):
    r, g, b, a = parse_color(c)
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    chroma = (max(r, g, b) - min(r, g, b)) / 255
    if chroma < 0.08 and kind in ('bg', 'line'):
        h, s = 205 / 360, 0.28  # 흰색 · 크림색 계열은 사이트 다크 바탕과 같은 푸른 회색으로
    if kind == 'bg':
        if l <= 0.62:
            return None  # 진한 바탕(버튼 등)은 그대로
        l2, s2 = 0.115 + (1 - l) * 0.42, s * 0.45
    elif kind == 'line':
        if l <= 0.62:
            return None
        l2, s2 = 0.21 + (1 - l) * 0.25, s * 0.35
    elif kind == 'tshadow':
        if l <= 0.6:
            return None
        return '#0000'  # 밝은 글자 그림자(눌린 글씨 효과)는 다크에서 번져 보여서 없앰
    elif kind == 'shadow':
        if l <= 0.78:
            return None  # 색 있는 표시줄(활성 막대 등)은 그대로, 밝은 종이 그림자만 어둡게
        return fmt(5, 9, 12, min(1.0, a * 1.4 if a < 1 else 1.0))
    else:  # text
        if l >= 0.58:
            return None  # 이미 밝은 글자(흰 글자 버튼 등)는 그대로
        l2, s2 = min(0.9, max(0.74, 1.02 - l)), min(1.0, s * 0.85)
    r2, g2, b2 = colorsys.hls_to_rgb(h, l2, s2)
    return fmt(r2 * 255, g2 * 255, b2 * 255, a)


def kind_of(prop):
    p = prop.strip().lower()
    if p in PROPS_BG:
        return 'bg'
    if p in PROPS_LINE:
        return 'line'
    if p in PROPS_SHADOW:
        return 'shadow'
    if p == 'text-shadow':
        return 'tshadow'
    if p in PROPS_TEXT:
        return 'text'
    return None


def convert_decls(body):
    out = []
    for decl in body.split(';'):
        if ':' not in decl:
            continue
        prop, val = decl.split(':', 1)
        k = kind_of(prop)
        if not k or prop.strip().startswith('--') or 'url(' in val:
            continue
        changed = False

        def sub(m):
            nonlocal changed
            t = transform(m.group(0), k)
            if t is None:
                return m.group(0)
            changed = True
            return t
        v2 = COLOR_RE.sub(sub, val)
        if changed:
            out.append(f'{prop.strip()}:{v2.strip()}')
    return out


def prefix(sel):
    parts = []
    for s in sel.split(','):
        s = s.strip()
        if not s or s.startswith(':root') or s.startswith('html') or s.startswith('@'):
            if s.startswith('html') and not s.startswith('html['):
                parts.append(PRE + s[4:])
            continue
        if s.startswith('body'):
            parts.append(f'{PRE} {s}')
        else:
            parts.append(f'{PRE} {s}')
    return ', '.join(parts)


def strip_comments(css):
    return re.sub(r'/\*.*?\*/', '', css, flags=re.S)


def walk(css):
    """{} 블록을 차례로 돌며 변환된 규칙 문자열을 돌려줍니다 (@media · @container · @supports 는 안으로)."""
    out, i, n = [], 0, len(css)
    while i < n:
        j = css.find('{', i)
        if j < 0:
            break
        head = css[i:j].strip()
        depth, k = 1, j + 1
        while k < n and depth:
            if css[k] == '{':
                depth += 1
            elif css[k] == '}':
                depth -= 1
            k += 1
        body = css[j + 1:k - 1]
        if head.startswith('@media') or head.startswith('@container') or head.startswith('@supports'):
            inner = walk(body)
            if inner:
                out.append(head + ' {\n' + '\n'.join('  ' + x for x in inner) + '\n}')
        elif head.startswith('@'):
            pass  # @font-face · @keyframes · @view-transition 등
        else:
            sel = prefix(head)
            decls = convert_decls(body) if sel else []
            if decls:
                out.append(f'{sel} {{ {"; ".join(decls)}; }}')
        i = k
    return out


def main():
    text = CSS.read_text(encoding='utf-8')
    if BEGIN in text:
        a = text.index(BEGIN)
        b = text.index(END) + len(END)
        text = text[:a].rstrip() + '\n' + text[b:]
    stop = text.index(STOP)
    src = strip_comments(text[:text.rfind('/*', 0, stop)])
    rules = walk(src)
    block = (f'{BEGIN} — .github/scripts/dark_css.py 가 만든 묶음, 손으로 고치지 말 것.\n'
             '   위쪽 예전 규칙의 밝은 바탕 · 선 · 그림자는 어둡게, 진한 글자는 밝게 바꾼 것 */\n'
             + '\n'.join(rules) + f'\n{END}\n')
    marker = '/* ---------- 다크 모드: 색 변수 ---------- */'
    m = text.index(marker)
    # 색 변수 묶음 바로 뒤(손으로 쓴 덮어쓰기 앞)에 넣음
    after_vars = text.index('}\n', m) + 2
    text = text[:after_vars] + '\n' + block + text[after_vars:]
    CSS.write_text(text, encoding='utf-8')
    print(f'{len(rules)} rules')


if __name__ == '__main__':
    main()
