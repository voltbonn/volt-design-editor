"""Compare two folders of screenshots from shots.js; prints the changed area of every file that differs.
usage: python3 tests/visual/compare.py <before-dir> <after-dir> [diff-dir]"""
import os, sys
from PIL import Image, ImageChops

a_dir, b_dir = sys.argv[1], sys.argv[2]
out = sys.argv[3] if len(sys.argv) > 3 else None
bad = 0
for f in sorted(os.listdir(a_dir)):
    if not f.endswith('.png'):
        continue
    if not os.path.exists(os.path.join(b_dir, f)):
        print(f'{f}: missing'); bad += 1; continue
    a = Image.open(os.path.join(a_dir, f)).convert('RGB')
    b = Image.open(os.path.join(b_dir, f)).convert('RGB')
    if a.size != b.size:
        print(f'{f}: size {a.size} -> {b.size}'); bad += 1; continue
    box = ImageChops.difference(a, b).getbbox()
    if box:
        bad += 1
        print(f'{f}: differs in {box}')
        if out:
            os.makedirs(out, exist_ok=True)
            w = a.width
            sheet = Image.new('RGB', (w * 2, a.height), 'white')
            sheet.paste(a, (0, 0)); sheet.paste(b, (w, 0))
            sheet.save(os.path.join(out, f))
    else:
        print(f'{f}: same')
print(f'{bad} differ')
sys.exit(1 if bad else 0)
