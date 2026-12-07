# App notices (hidden file the Knitmetry app reads)

The app reads `https://mobeosstudio.com/knitmetry/notices/v1.json` once per launch (no parameters, no user data) and shows a notice
window once per `id`. Debug builds read `test.json` instead, so a trial never reaches people.

Nothing links here; the folder has `X-Robots-Tag: noindex, nofollow` and `Cache-Control: max-age=600` (`public/_headers`) and is not in the sitemap.
A change goes live in the app within ~10 minutes of the deploy.

## Files
- `v1.json` — the real list. Empty list = no notices: `{"version":1,"items":[]}`.
- `test.json` — one trial notice (15 languages, image, button) for checking the window.
- `img/` — images. Only files in this repo ship; the notice `image.url` must point here (or the same path on mobeosstudio.github.io).

## Format
```json
{ "version": 1, "items": [ {
  "id": "new-year-2027", "start": "2026-12-20T00:00:00Z", "end": "2027-01-10T00:00:00Z",
  "minApp": "1.2.0", "maxApp": "1.9.9",
  "title": {"en": "..", "ru": ".."}, "body": {"en": "..", "ru": ".."},
  "image": {"url": "https://mobeosstudio.com/knitmetry/notices/img/x.webp", "w": 800, "h": 400, "alt": {"en": ".."}, "urlDark": "..."},
  "button": {"label": {"en": ".."}, "action": "url", "target": "https://mobeosstudio.com/knitmetry/"}
} ] }
```
- Language keys: `ru uk de fr es it pl pt nb nl tr fi ja` and `en` (also `en-US`, `en-GB` when they differ). The app picks its language, else `en`.
  All 15 app languages, or at least `en`; a text without `en` and not complete fails the check.
- Plain text only (no HTML, no markdown). Limits: title 80, body 600, button label 30, image alt 120 characters; up to 20 items.
- Addressing by name: `title`, `body` and button `label` may contain `{name}` (the name the person gave the app, stored on the phone only).
  A language value is then an object `{"f": "...", "m": "...", "n": "..."}` (female / male / not specified-or-no name); a plain string is also fine when it has no `{name}`.
  Rules the check enforces: a text with `{name}` must be in the object form; `n` is required and has no `{name}`; no other `{...}` in texts; `{name}` counts as 30 characters toward the limits (the app's maximum name), so a label with `{name}` does not fit 30 — use `{name}` in title/body; not allowed in `image.alt`.
  The app picks: name given → form by gender, else `n`; no name → `n`. A `{name}` text is never shown without a name.
- `start`/`end` — UTC, `YYYY-MM-DDTHH:MM:SSZ`; `minApp`/`maxApp` — `x.y.z`, optional. `id` — `a-z 0-9 -`, up to 40, never reused (shown once per id).
- Image: ≤300 KB, side ≤2000, `w`/`h` must match the file; hosts mobeosstudio.com / mobeosstudio.github.io only, exact (no www, subdomain, port, user-info). If it fails to load the app shows the notice without it.
- Button `action`: `url` (https on mobeosstudio.com, mobeosstudio.github.io, play.google.com), `play` (package id or play.google.com link), `screen` (one of: home, projects, learn, tools, settings, about, motifs, size-grids).
- The schema is shared with the app (`apps/mobile/src/notices/`); change both sides together.

## Publishing order
1. Lyosha writes the text in ru → Тексты write en/de → Переводы do the other 12.
2. The picture comes only from Фотостудия or `brand/` (ОСНОВНОЙ); copy it to `img/`.
3. Edit `v1.json`, run `python tools/check_notices.py` (the build runs it too and fails on any error).
4. **Menu to Lyosha before the deploy** (it is a publication), then push `astro-site`, wait for the Cloudflare deploy and open the live file.
5. To withdraw a notice: remove the item (or set `end` in the past), same menu and deploy.

## Known window issues in app 1.2.0 (release, 07.12; fixed in 1.3.0)
Until people update, every notice in `v1.json` must work around two defects (the check warns about both):
- **All 15 languages in every text** (title, body, button label, image alt). With a fallback to English the "Understood" button stays in the app language and the window comes out mixed.
- **Picture + long text:** with a picture the window shows only ~3 lines of the body, the rest hides behind a scroll with no hint. Use no picture, or a very short text (the check warns above 110 characters).
