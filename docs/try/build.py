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
