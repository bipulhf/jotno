"""Deep-merge translation keys into apps/web/src/i18n/{bn,en}.json.

Usage: python3 scripts/i18n-merge.py <patch.json>   where patch = {"en": {...}, "bn": {...}}
Keeps key order of existing entries; new keys are appended.
"""
import json, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def merge(dst, src):
    for k, v in src.items():
        if isinstance(v, dict) and isinstance(dst.get(k), dict):
            merge(dst[k], v)
        else:
            dst[k] = v

patch = json.load(open(sys.argv[1], encoding='utf-8'))
for lang in ('en', 'bn'):
    p = os.path.join(ROOT, 'apps/web/src/i18n', f'{lang}.json')
    data = json.load(open(p, encoding='utf-8'))
    merge(data, patch.get(lang, {}))
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write('\n')
print('merged', sys.argv[1])
