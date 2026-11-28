"""Импорт текстов студии (Fable, заказ API 28.11) в src/data/studio.json. Запуск: python -X utf8 scripts/import_studio_texts.py"""
import json, re
from pathlib import Path
L = ['en', 'ru', 'uk', 'de', 'es', 'fr', 'it', 'pl', 'pt']
BASE = Path('D:/Project/knit_app_api/2811/site_texts/out_studio')
out = {}
for l in L:
    t = re.sub(r'^```(?:json)?\s*|\s*```$', '', (BASE / f'fable-site-studio-{l}.txt').read_text(encoding='utf8').strip())
    d = json.loads(t); assert d.pop('lang') == l and len(d['about']['facts']) == 4
    out[l] = d
Path('src/data/studio.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
print('ok', list(out))
