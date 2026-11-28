"""Применяет правки носителя (Opus, out_review) к faq.json / pieces.json / cta.json / studio.json.
Пропускает замечания про форму контактов, сеть/статьи и «факты» (их решает хозяйка сайта вручную). Запуск: python -X utf8 scripts/apply_review.py [--dry]"""
import json, re, sys
from pathlib import Path
B = Path('D:/Project/knit_app_api/2811/site_texts/out_review')
D = {n: json.loads(Path(f'src/{p}').read_text(encoding='utf8')) for n, p in
     [('faq', 'data/faq.json'), ('pieces', 'data/pieces.json'), ('cta', 'i18n/cta.json'), ('studio', 'data/studio.json')]}
SKIP = re.compile(r'download|скачив|завантаж|Artikel|artículo|article|articol|artykuł|artigo|articles|статьи с сайта|статті з сайту|from the network|из сети|з мережі|Netz|réseau|form|форм[уыой]|Formular|formulaire|formulario|modulo|formularz|formulário', re.I)
def resolve(lang, path):
    m = re.match(r'(faq|pieces|cta|studio)(.*)', path)
    root = m.group(1); rest = m.group(2)
    cur = D[root]
    if root == 'pieces':
        pid = re.match(r'\.(\w+)\.blurb', rest)
        if not pid: return None
        for p in cur['pieces']:
            if p['id'] == pid.group(1): return p['blurb'], lang
        return None
    cur = cur[lang] if root != 'cta' else cur
    if root == 'cta': return cur, lang
    parent, key = cur, None
    for tok in re.findall(r'\.(\w+)|\[(\d+)\]', rest):
        name, idx = tok
        k = name if name else int(idx)
        parent, key = cur, k
        cur = cur[k]
    return parent, key
applied = skipped = 0
log = []
for lang in ['en', 'ru', 'uk', 'de', 'es', 'fr', 'it', 'pl', 'pt']:
    r = json.loads(re.sub(r'^```(?:json)?\s*|\s*```$', '', (B / f'opus-site-review-{lang}.txt').read_text(encoding='utf8').strip()))
    for i in r['issues']:
        path, q, fx = i.get('path', ''), i.get('quote', '').strip().rstrip('.…').strip(), i.get('fix', '')
        if i.get('severity') == 'fact' or path.endswith(('contact.text', '.date')) or path.startswith('studio.news') and 'date' in path or SKIP.search(i.get('problem', '') + ' ' + fx + ' ' + q) or not q or not fx:
            skipped += 1; log.append(('SKIP', lang, path, q[:60])); continue
        try:
            res = resolve(lang, path)
            parent, key = res
            txt = parent[key]
        except Exception:
            skipped += 1; log.append(('NOPATH', lang, path, q[:60])); continue
        if q not in txt:
            skipped += 1; log.append(('NOQUOTE', lang, path, q[:60])); continue
        fxs = fx.strip() if q.endswith(('.', '!', '?')) or txt.strip() == q else fx.strip().rstrip('.')
        idx = txt.index(q); pre, post = txt[:idx], txt[idx + len(q):]
        # правка нередко повторяет слова, стоящие вокруг цитаты: срастить без дублей
        for k in range(min(len(pre), len(fxs)), 2, -1):
            if fxs.startswith(pre[-k:]): pre = pre[:-k]; break
        for k in range(min(len(post), len(fxs)), 2, -1):
            if fxs.endswith(post[:k]): post = post[k:]; break
        parent[key] = pre + fxs + post
        applied += 1; log.append(('OK', lang, path, q[:60]))
print('applied', applied, 'skipped', skipped)
for x in log:
    if x[0] != 'OK': print(*x)
if '--dry' not in sys.argv:
    for n, p in [('faq', 'data/faq.json'), ('pieces', 'data/pieces.json'), ('cta', 'i18n/cta.json'), ('studio', 'data/studio.json')]:
        Path(f'src/{p}').write_text(json.dumps(D[n], ensure_ascii=False, indent=2 if n == 'pieces' else 1) + '\n', encoding='utf8')
