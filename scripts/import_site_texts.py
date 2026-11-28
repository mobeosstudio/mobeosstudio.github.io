"""Импорт текстов заказа API (Fable) в сайт: blurb изделий, CTA инструментов, FAQ.
Источники: knit_app_api/2811/site_texts/out_texts и out_faq (файлы *.txt с JSON). Запуск: python -X utf8 scripts/import_site_texts.py
"""
import json
import re
from pathlib import Path

LANGS = ['en', 'ru', 'uk', 'de', 'es', 'fr', 'it', 'pl', 'pt']
BASE = Path('D:/Project/knit_app_api/2811/site_texts')
SUPPORT = 'support@mobeosstudio.com'


def load(path: Path) -> dict:
    text = path.read_text(encoding='utf8').strip()
    text = re.sub(r'^```(?:json)?\s*|\s*```$', '', text)
    return json.loads(text)


pieces_path = Path('src/data/pieces.json')
pieces = json.loads(pieces_path.read_text(encoding='utf8'))
ids = [p['id'] for p in pieces['pieces']]
cta, faq = {}, {}
for lang in LANGS:
    t = load(BASE / 'out_texts' / f'fable-site-texts-{lang}.txt')
    assert t['lang'] == lang, (lang, t['lang'])
    assert set(t['pieces']) == set(ids), (lang, set(ids) ^ set(t['pieces']))
    for p in pieces['pieces']:
        p['blurb'][lang] = t['pieces'][p['id']].strip()
    cta[lang] = t['cta'].strip()
    f = load(BASE / 'out_faq' / f'fable-site-faq-{lang}.txt')
    assert f['lang'] == lang
    faq[lang] = [{'q': x['q'].strip(), 'a': x['a'].replace('{{SUPPORT_EMAIL}}', SUPPORT).replace('{SUPPORT_EMAIL}', SUPPORT).strip()} for x in f['faq']]
    assert 8 <= len(faq[lang]) <= 12, (lang, len(faq[lang]))
pieces_path.write_text(json.dumps(pieces, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
Path('src/i18n/cta.json').write_text(json.dumps(cta, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
Path('src/data/faq.json').write_text(json.dumps(faq, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
print('ok', len(ids), 'pieces,', {k: len(v) for k, v in faq.items()})
