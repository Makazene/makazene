# Instructions for Claude

This is the source of https://makazene.com. GitHub Pages publishes everything on `main`.

## Before every push that changes a .js or .css file

The owner does not run any scripts for this: do both steps yourself, and commit the results together with the change.

1. **Remake `makers/js/viewer-sources.js`.** It holds copies of the preview scripts and `preview.css` for "Create shareable zine". Never edit it by hand.
2. **Update the `?v=` codes.** Every local script and stylesheet linked from an HTML file has `?v=` followed by the first 8 characters of the SHA-1 of the file it points to, so that browsers fetch changed files. A newly added `<script src>` or `<link href>` needs one too: write it with `?v=00000000` and the command below fills it in.

This does both. Run it from the repository root. It changes nothing if everything is already up to date:

```bash
python3 - <<'PY'
import hashlib, json, re, subprocess
from pathlib import Path

src = Path('makers/js/viewer-sources.js')
old = src.read_text(encoding='utf-8')
start = old.index('window.MakazeneViewerSources = {')
names = re.findall(r'^ "([^"]+)": "', old[start:], re.M)
folder = lambda n: Path('makers/css' if n.endswith('.css') else 'makers/js')
body = ',\n'.join(f' {json.dumps(n)}: {json.dumps((folder(n) / n).read_text(encoding="utf-8"))}' for n in names)
new = old[:start] + 'window.MakazeneViewerSources = {\n' + body + '\n};\n'
if new != old:
    src.write_text(new, encoding='utf-8')
    print('remade', src)

for name in subprocess.check_output(['git', 'ls-files', '*.html'], text=True).splitlines():
    page = Path(name)
    text = page.read_text(encoding='utf-8')
    def version(m):
        code = hashlib.sha1((page.parent / m[1]).read_bytes()).hexdigest()[:8]
        return f'{m[1]}?v={code}'
    updated = re.sub(r'([\w./-]+\.(?:js|css))\?v=[0-9a-f]+', version, text)
    if updated != text:
        page.write_text(updated, encoding='utf-8')
        print('updated', page)
PY
```

Then check with `git diff --stat` that only the expected files changed. If a new preview script has to be part of shareable zines, add its name to `viewer-sources.js` as well as to `makers/js/export-viewer.js`.

Images and fonts have no version codes. If one is replaced, give the new file a new name and update the links to it.

## Keep

- `CNAME` links the site to makazene.com. Do not remove it.
