"""Writes release.js for both apps: the public release name and the 'what's new' bullets (shown after an update)."""
import json, re, sys
name = open('RELEASE_NAME').read().strip()
notes = []
for line in open('RELEASE_NOTES.md', encoding='utf-8'):
    m = re.match(r'\s*-\s+(.*)', line)
    if m: notes.append(re.sub(r'\*\*(.+?)\*\*', r'\1', m.group(1)).strip())
js = f"window.BINKX_RELEASE = {json.dumps(name)};\nwindow.BINKX_NOTES = {json.dumps(notes, ensure_ascii=False)};\n"
for p in sys.argv[1:]:
    open(p, 'w', encoding='utf-8').write(js)
