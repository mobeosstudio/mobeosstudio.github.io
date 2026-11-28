# mobeosstudio.com — исходники сайта (Astro + Cloudflare Pages)
Хозяйка: сессия site. Ветка `astro-site` — новый сайт; `main` обслуживает GitHub Pages (живой сайт) до переключения DNS.
Сборка: `npm install && npm run build` → `dist/`. Cloudflare Pages: build command `npm run build`, output `dist`, Node 22+.
Языки (11): en (без префикса), ru uk de es fr it pl pt nb nl (/<lang>/…). Темы: studio (чёрно-золотая), knit (/knitmetry/…, тёплая).
Не ломать: /privacy (Play), /privacy.html, /app-ads.txt, /google7b10…html, /mail/…, /p/ (noindex, для картинок promo).
