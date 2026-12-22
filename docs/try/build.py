"""Copies the real Android UI into docs/try so the website can run it, and lifts the real translate wave out of wave3.js.
Run after changing the app's UI:  python3 docs/try/build.py   (docs/try/demo.js, demo-data.js and fonts/ are kept)"""
import os, re, shutil
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ui, out = os.path.join(root, 'app/src/main/assets/ui'), os.path.join(root, 'docs/try')
os.makedirs(out, exist_ok=True)
for f in os.listdir(ui):
    if f.endswith(('.js', '.css', '.png')) and f != 'share.js': shutil.copy(os.path.join(ui, f), out)
def patch(name, *subs):
    p = os.path.join(out, name); s = open(p, encoding='utf8').read()
    for a, b in subs:
        assert a in s, (name, a); s = s.replace(a, b)
    open(p, 'w', encoding='utf8').write(s)
patch('app.js', ("return `https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=64`;", "return DEMO.icon(new URL(url).hostname);"))
patch('wave3.js', ('`https://www.google.com/s2/favicons?domain=${aiHost(ai)}&sz=64`', 'DEMO.icon(aiHost(ai))'))
html = open(os.path.join(ui, 'index.html'), encoding='utf8').read()
html = html.replace('<title>Binkx</title>', '<title>Try Binkx</title><meta name="robots" content="noindex"><link rel="icon" href="../icon.png">')
html = html.replace('<script src="release.js">', '<script src="demo-data.js"></script>\n<script src="demo.js"></script>\n<script src="release.js">').replace('<script src="app.js"></script>', '<script src="app.js"></script>\n<script src="demo-after.js"></script>')
open(os.path.join(out, 'index.html'), 'w', encoding='utf8').write(html)
w = open(os.path.join(ui, 'wave3.js'), encoding='utf8').read()
fx = re.search(r'const PAGE_FX = `(.*?)`;\n', w, re.S).group(1)
assert '${' not in fx and '`' not in fx
open(os.path.join(out, 'wave.js'), 'w', encoding='utf8').write("/* the translate wave, taken from the app by docs/try/build.py */\nwindow.binkxWave = () => {\n" + fx + "\n};\n")
# the animation loops on the website: the app's own code, lifted out as it is
app = open(os.path.join(ui, 'app.js'), encoding='utf8').read(); src = open(os.path.join(ui, 'index.html'), encoding='utf8').read()
cut = lambda t, a, b: t[t.index(a):t.index(b, t.index(a)) + len(b)]
boot = cut(w, 'const BinkxBoot = (() => {', '\n})();').replace('const BinkxBoot = (() => {', 'window.binkxBoot = () => {', 1)[:-len('})();')] + '};'
intro = cut(w, 'const BinkxIntro = (() => {', '\n})();')
wave = cut(w, 'const BXW_PATH', '\nfunction bxWave(') .rsplit('\nfunction bxWave(', 1)[0] + '\n' + cut(w, 'function bxWave(el', '\n}\n')
mark = 'const LOGO = window.BINKX_LOGO;\n' + cut(app, 'function wordmarkHtml', '\n}\n')
swap = 'const MOTION = 1;\n' + cut(app, 'let lastPoint = ', '\n') + cut(app, 'try { CSS.registerProperty', '\n') + cut(app, 'function themeSwap', '\n}\n')
spring = cut(app, 'function springEasing', '\n}\n') + cut(app, 'const SPRING = ', ', ')[:-2] + ';\n'
icons = ''.join(re.findall(r'<symbol id="i-.*?</symbol>', src, re.S))
assert '`' not in icons
open(os.path.join(out, 'anim-lift.js'), 'w', encoding='utf8').write('/* lifted out of the app by docs/try/build.py, do not edit */\n' + '\n'.join([boot, intro, wave, mark, spring, swap]) + '\nwindow.BX_ICONS = `' + icons + '`;\n')
# the laptop UI, for the search bar, translate, vertical tabs, split screen and colour loops
win = os.path.join(root, 'desktop/ui'); same = lambda f: open(os.path.join(win, f), 'rb').read() == open(os.path.join(ui, f), 'rb').read()
wh = open(os.path.join(win, 'index.html'), encoding='utf8').read()
wh = re.sub(r'\s*<meta http-equiv="Content-Security-Policy".*?/>', '', wh, flags=re.S).replace('<script src="boot.js"></script>\n', '')
for f in ('app.js', 'style.css', 'fun.css', 'wave3.css', 'wave3.js'):
    t = open(os.path.join(win, f), encoding='utf8').read()
    if f == 'app.js':
        for a, b in [('return `https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=64`;', 'return DEMO.icon(new URL(url).hostname);'), ('"../assets/icon.png"', '"icon.png"')]:
            assert a in t, a; t = t.replace(a, b)
    if f == 'wave3.js':
        a = '`https://www.google.com/s2/favicons?domain=${aiHost(ai)}&sz=64`'; assert a in t; t = t.replace(a, 'DEMO.icon(aiHost(ai))')
    open(os.path.join(out, 'win-' + f), 'w', encoding='utf8').write(t); assert f'"{f}"' in wh; wh = wh.replace(f'"{f}"', f'"win-{f}"')
for f in ('logo-data.js', 'reconcile.js', 'updates.js', 'micro.js', 'remix.js', 'micro.css', 'updates.css', 'release.js'): assert same(f), f
wh = wh.replace('<head>', '<head>\n  <meta name="robots" content="noindex"><meta name="viewport" content="width=device-width"><script src="clock.js"></script>').replace('<script src="release.js"></script>', '<script src="demo-data.js"></script>\n<script src="release.js"></script>\n<script src="win-demo.js"></script>').replace('../assets/', '')
open(os.path.join(out, 'win.html'), 'w', encoding='utf8').write(wh)
