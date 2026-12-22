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
L = "/[?&]loop/.test(location.search)&&document.write('<script src=\"%s.js\"><\\/script>')"
html = html.replace('<link rel="icon" href="../icon.png">', '<link rel="icon" href="../icon.png"><script>' + L % 'clock' + '</script>').replace('<script src="demo-after.js"></script>', '<script src="demo-after.js"></script>\n<script>' + L % 'loop' + '</script>')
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
spring = cut(app, 'function springEasing', '\n}\n') + cut(app, 'const SPRING = ', ', ')[:-2] + ';\n'
icons = ''.join(re.findall(r'<symbol id="i-.*?</symbol>', src, re.S))
assert '`' not in icons
open(os.path.join(out, 'anim-lift.js'), 'w', encoding='utf8').write('/* lifted out of the app by docs/try/build.py, do not edit */\n' + '\n'.join([boot, intro, wave, mark, spring]) + '\nwindow.BX_ICONS = `' + icons + '`;\n')
