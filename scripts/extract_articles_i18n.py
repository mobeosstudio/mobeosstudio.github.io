"""Достаёт строки раздела «Статьи» из i18n приложения (ветка claude/articles-104) в src/i18n/articles.app.json."""
import json
import re
import subprocess

LANGS = ['en', 'ru', 'uk', 'de', 'es', 'fr', 'it', 'pl', 'pt']
KEYS = ['learnArticles', 'learnArticlesEmpty', 'learnArticlesAll']
out = {}
for lang in LANGS:
    text = subprocess.run(
        ['git', '-C', 'D:/Project/knit_app', 'show', f'claude/articles-104:apps/mobile/src/i18n/{lang}.home.ts'],
        capture_output=True, text=True, encoding='utf8').stdout
    row = {}
    for key in KEYS:
        m = re.search(r"^\s*" + key + r":\s*'((?:[^'\\]|\\.)*)'", text, re.M) \
            or re.search(r'^\s*' + key + r':\s*"((?:[^"\\]|\\.)*)"', text, re.M)
        row[key] = m.group(1).replace("\\'", "'") if m else None
    out[lang] = row
with open('src/i18n/articles.app.json', 'w', encoding='utf8') as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
print({k: v['learnArticlesEmpty'] for k, v in out.items()})
