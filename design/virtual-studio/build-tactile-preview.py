#!/usr/bin/env python3
"""Build the tactile studio review HTML and current source/asset handoff ZIP. Python 3, no deps."""
from pathlib import Path
import base64
import hashlib
import json
import re
import shutil
import sys
import zipfile

ROOT = Path(__file__).resolve().parent
OUT = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / 'exports'
OUT.mkdir(parents=True, exist_ok=True)

source = (ROOT / 'tactile-preview/index.html').read_text(encoding='utf-8')
css = (ROOT / 'tactile-preview/styles.css').read_text(encoding='utf-8')
js = (ROOT / 'tactile-preview/preview.js').read_text(encoding='utf-8')
assets = {p.name: 'data:image/webp;base64,' + base64.b64encode(p.read_bytes()).decode()
          for p in sorted((ROOT / 'assets').glob('*.webp'))}
if len(assets) != 14:
    raise SystemExit('Expected four room masters, four phone derivatives, four portraits and two material textures.')
source = source.replace('<link rel="stylesheet" href="styles.css">', '<style>\n' + css + '\n</style>')
source, n = re.subn(r'<script\s+src="preview\.js"\s+defer></script>', '', source)
if n != 1:
    raise SystemExit('Preview script tag changed; update the bundler rather than silently dropping it.')
source = source.replace('</body>', '<script>window.STUDIO_ASSETS=' + json.dumps(assets) + ';</script>\n<script>\n' + js + '\n</script>\n</body>')
if re.search(r'<(?:script|link)[^>]+(?:src|href)="https?://', source):
    raise SystemExit('Portable preview must not depend on network scripts or styles.')

review = (ROOT / 'review-tactile.html').read_text(encoding='utf-8')
review = review.replace('src="tactile-preview/index.html"', 'id="studioPreview"')
encoded = json.dumps(source, ensure_ascii=False).replace('<', '\\u003c')
review = review.replace('</body>', '<script type="application/json" id="previewSource">' + encoded + '</script><script>document.getElementById("studioPreview").srcdoc=JSON.parse(document.getElementById("previewSource").textContent);</script></body>')
preview_file = OUT / 'Tactile-Studio-Preview.html'
preview_file.write_text(source, encoding='utf-8')
device_file = OUT / 'Tactile-Studio-Device-Review.html'
device_file.write_text(review, encoding='utf-8')

# A simple internal QA distribution. It is intentionally ignored by Git.
qa = ROOT / 'dist'
qa.mkdir(exist_ok=True)
(qa / 'index.html').write_text((ROOT / 'review-tactile.html').read_text(encoding='utf-8'), encoding='utf-8')
(qa / 'studio.html').write_text(source, encoding='utf-8')
(qa / 'portable-review.html').write_text(review, encoding='utf-8')
shutil.copytree(ROOT / 'tactile-preview', qa / 'tactile-preview', dirs_exist_ok=True)
shutil.copytree(ROOT / 'assets', qa / 'assets', dirs_exist_ok=True)

include = ['README.md', 'DESIGN-SYSTEM.md', 'TOKENS.json', 'ASSETS.json',
           'GENERATIVE-ASSETS.md', 'QA-TACTILE.md', 'TACTILE-DIRECTION.md', 'ROUTING-EXPERIENCE.md', 'TOKENS-TACTILE.json', 'review-tactile.html', 'build-tactile-preview.py']
kit_file = OUT / 'Tactile-Studio-Claude-Kit.zip'
with zipfile.ZipFile(kit_file, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=8) as archive:
    for name in include:
        if name == 'DESIGN-SYSTEM.md':
            text = (ROOT / name).read_text(encoding='utf-8').replace('../../docs/REMOTE-COLLAB-CLAUDE-HANDOVER-2026-12-15.md', 'TECHNICAL-HANDOVER.md')
            archive.writestr('Tactile-Studio-Claude-Kit/' + name, text)
        else:
            archive.write(ROOT / name, 'Tactile-Studio-Claude-Kit/' + name)
    for folder in ('tactile-preview', 'assets', 'concepts'):
        for path in sorted((ROOT / folder).rglob('*')):
            if path.is_file():
                archive.write(path, 'Tactile-Studio-Claude-Kit/' + str(path.relative_to(ROOT)))
    archive.write(preview_file, 'Tactile-Studio-Claude-Kit/Tactile-Studio-Preview.html')
    archive.write(device_file, 'Tactile-Studio-Claude-Kit/Tactile-Studio-Device-Review.html')
    handover = ROOT.parent.parent / 'docs/REMOTE-COLLAB-CLAUDE-HANDOVER-2026-12-15.md'
    if handover.exists():
        archive.write(handover, 'Tactile-Studio-Claude-Kit/TECHNICAL-HANDOVER.md')
with zipfile.ZipFile(kit_file) as check:
    bad = check.testzip()
    if bad:
        raise SystemExit('ZIP integrity check failed: ' + bad)
for path in (preview_file, device_file, kit_file):
    print(json.dumps({'file': str(path), 'bytes': path.stat().st_size,
                      'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}))
