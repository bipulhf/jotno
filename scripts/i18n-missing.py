"""List translation keys used in apps/web/src that are missing from en.json (literal keys only)."""
import json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = os.path.join(ROOT, 'apps/web/src')
def flat(d, p=''):
    out = {}
    for k, v in d.items():
        kk = f'{p}.{k}' if p else k
        if isinstance(v, dict): out.update(flat(v, kk))
        else: out[kk] = v
    return out
en = flat(json.load(open(os.path.join(src, 'i18n/en.json'))))
used = set(); dynamic = set()
for dp, _, fs in os.walk(src):
    for f in fs:
        if not f.endswith(('.ts', '.tsx')) or f.endswith('.test.tsx') or f.endswith('.test.ts'): continue
        s = open(os.path.join(dp, f), encoding='utf-8').read()
        for m in re.finditer(r"\bt\(\s*'([a-zA-Z0-9_.]+)'", s): used.add(m.group(1))
        for m in re.finditer(r"\bt\(\s*`([a-zA-Z0-9_.]+)\.\$\{", s): dynamic.add(m.group(1))
missing = sorted(k for k in used if k not in en)
print('MISSING:'); [print(' ', k) for k in missing]
print('DYNAMIC PREFIXES:'); [print(' ', k, '(ok)' if any(x.startswith(k + '.') for x in en) else '(MISSING)') for k in sorted(dynamic)]
