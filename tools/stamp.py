#!/usr/bin/env python3
"""Gives every file of the editor a version in its address (?v=<build>), so browsers and
Cloudflare never mix old and new files. Run it before every commit:

    python3 tools/stamp.py

The build is a hash of all files, so it only changes when a file changes."""
import hashlib, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'public'  # the editor's files, served as they are
V = re.compile(r'\?v=[0-9a-f]{10}')


def build_id():
    h = hashlib.sha1()
    files = [ROOT / 'index.html', ROOT / 'sw.js', ROOT / 'manifest.webmanifest']
    for d in ['js', 'css', 'templates', 'assets']:
        files += sorted(p for p in (ROOT / d).rglob('*') if p.is_file())
    for p in files:
        data = p.read_bytes()
        if p.suffix in ('.html', '.css', '.js'):
            data = V.sub('', data.decode('utf-8')).encode('utf-8')
            data = re.sub(rb'<meta name="build" content="[^"]*"\s*/?>', b'', data)
        h.update(str(p.relative_to(ROOT)).encode() + b'\0' + data)
    return h.hexdigest()[:10]


def main():
    b = build_id()
    html = ROOT / 'index.html'
    s = V.sub('', html.read_text('utf-8'))
    s = re.sub(r'((?:href|src)="(?:css|js)/[^"?]+)"', r'\1?v=' + b + '"', s)
    s = re.sub(r'<meta name="build" content="[^"]*"\s*/?>', f'<meta name="build" content="{b}" />', s)
    html.write_text(s, 'utf-8')
    # the Design Academy loads the editor's colours, sizes and fonts too
    acad = ROOT.parent / 'academy' / 'index.html'
    a = V.sub('', acad.read_text('utf-8'))
    a = re.sub(r'((?:href|src)="/(?:css|js)/[^"?]+)"', r'\1?v=' + b + '"', a)
    acad.write_text(a, 'utf-8')
    css = ROOT / 'css' / 'fonts.css'
    c = V.sub('', css.read_text('utf-8'))
    c = re.sub(r"(url\('\.\./assets/fonts/[^'?]+)'", r"\1?v=" + b + "'", c)
    css.write_text(c, 'utf-8')
    print('build', b)


if __name__ == '__main__':
    main()
