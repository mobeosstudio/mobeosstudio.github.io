#!/usr/bin/env python3
"""Check the app-notice files in public/knitmetry/notices/ (v1.json, test.json).

Run from the repo root:  python tools/check_notices.py
Exit code 1 on any error; the build (npm run build) runs it first, so a bad file never ships.
The schema is shared with the app (apps/mobile/src/notices/); see public/knitmetry/notices/README.md.
"""
import json
import re
import struct
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "public"
NOTICES = PUB / "knitmetry" / "notices"
FILES = ["v1.json", "test.json"]

NON_EN = ["ru", "uk", "de", "fr", "es", "it", "pl", "pt", "nb", "nl", "tr", "fi", "ja"]
ALLOWED_KEYS = set(NON_EN) | {"en", "en-US", "en-GB"}
HOSTS = {"mobeosstudio.com", "mobeosstudio.github.io", "play.google.com"}
IMG_HOSTS = {"mobeosstudio.com", "mobeosstudio.github.io"}
ACTIONS = {"url", "play", "screen"}
ROUTES = {"home", "projects", "learn", "tools", "settings", "about", "motifs", "size-grids"}  # the app's own allow-list
MAX_ITEMS = 20
LIMITS = {"title": 80, "body": 600, "label": 30, "alt": 120}
MAX_IMG_BYTES = 300 * 1024
MAX_IMG_SIDE = 2000
ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,39}$")
VER_RE = re.compile(r"^\d{1,4}\.\d{1,4}\.\d{1,4}$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")
ROUTE_RE = re.compile(r"^[A-Za-z0-9/_-]{1,60}$")
PLAY_PKG_RE = re.compile(r"^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$")  # as in the app (allow.ts)
BAD_URL_CHARS = re.compile(r"[\s\x00-\x1f\x7f-\x9f\\]")
BAD_TEXT_CHARS = re.compile(r"[\x00-\x09\x0b-\x1f\x7f]")
MAX_TARGET = 300
MARKUP_RE = re.compile(r"<[a-zA-Z/!?]|\*\*|\[[^\]]*\]\([^)]*\)|&[a-z]+;")


def parse_date(s):
    if not isinstance(s, str) or not DATE_RE.match(s):
        return None
    try:
        return datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ")
    except ValueError:
        return None


def check_https(url, hosts, where, errs):
    if not isinstance(url, str):
        errs.append(f"{where}: not a string")
        return None
    if not url or len(url) > MAX_TARGET or BAD_URL_CHARS.search(url):
        errs.append(f"{where}: empty, longer than {MAX_TARGET}, or has spaces/control characters/backslash")
        return None
    p = urlparse(url)
    if p.scheme != "https" or p.hostname not in hosts or p.netloc != p.hostname or p.username or p.password:
        errs.append(f"{where}: must be https on {sorted(hosts)}: {url!r}")
        return None
    return p


NAME = "{name}"
NAME_LEN = 30  # the app counts {name} as a 30-character name (its maximum) and drops the notice if a limit is exceeded
FORMS = {"f", "m", "n"}


def check_one_text(v, limit, where, allow_name, errs):
    """One language value: a string, or (title/body/label only) {"f":..,"m":..,"n":..} for the addressing-by-name forms."""
    if isinstance(v, dict):
        if not allow_name:
            errs.append(f"{where}: forms {{f,m,n}} are only for title, body and button label")
            return
        bad = set(v) - FORMS
        if bad:
            errs.append(f"{where}: unknown form keys {sorted(bad)} (allowed f, m, n)")
        if "n" not in v:
            errs.append(f"{where}: forms need 'n' (no name / not specified)")
        parts = {k: x for k, x in v.items() if k in FORMS}
        if not parts:
            return
    else:
        parts = {"": v}
    for k, x in parts.items():
        w = f"{where}.{k}" if k else where
        if not isinstance(x, str) or not x.strip():
            errs.append(f"{w}: empty or not a string")
            continue
        if BAD_TEXT_CHARS.search(x):
            errs.append(f"{w}: control characters are not allowed (a line break is fine)")
        has_name = NAME in x
        rest = x.replace(NAME, "")
        if "{" in rest or "}" in rest:
            errs.append(f"{w}: only the {NAME} placeholder is allowed in braces")
        if has_name and not allow_name:
            errs.append(f"{w}: {NAME} is not allowed here")
        if has_name and k == "n":
            errs.append(f"{w}: the 'n' form (no name) must not contain {NAME}")
        if not k and has_name:
            errs.append(f"{w}: text with {NAME} needs the forms object {{\"n\": text without {NAME}, \"f\": .., \"m\": ..}} "
                        f"(without a name a {NAME} text is never shown)")
        shown = len(x.strip().replace(NAME, "x" * NAME_LEN))
        if shown > limit:
            errs.append(f"{w}: {shown} chars (with a {NAME_LEN}-char name), limit {limit}")
        if MARKUP_RE.search(rest):
            errs.append(f"{w}: HTML/markdown is not allowed")


def check_texts(obj, field, limit, where, errs, warns, required=True, allow_name=True):
    """A {lang: text} map. Needs en, or every app language (en-US + en-GB count as English)."""
    if not isinstance(obj, dict) or not obj:
        if required:
            errs.append(f"{where}.{field}: missing or not a language map")
        return
    for k, v in obj.items():
        if k not in ALLOWED_KEYS:
            errs.append(f"{where}.{field}.{k}: unknown language key (allowed: {sorted(ALLOWED_KEYS)})")
        else:
            check_one_text(v, limit, f"{where}.{field}.{k}", allow_name, errs)
    english = "en" in obj or ("en-US" in obj and "en-GB" in obj)
    missing = [k for k in NON_EN if k not in obj]
    if not english and missing:
        errs.append(f"{where}.{field}: needs 'en' (or all 15 languages); missing {missing}")
    elif missing:
        warns.append(f"{where}.{field}: {len(missing)} languages fall back to English: {missing}")


def check_image(img, where, errs, warns):
    if not isinstance(img, dict):
        errs.append(f"{where}.image: not an object")
        return
    for k in img:
        if k not in {"url", "w", "h", "alt", "urlDark"}:
            errs.append(f"{where}.image.{k}: unknown field")
    for key in ("url", "urlDark"):
        if key not in img:
            if key == "url":
                errs.append(f"{where}.image.url: missing")
            continue
        p = check_https(img[key], IMG_HOSTS, f"{where}.image.{key}", errs)
        if not p:
            continue
        f = PUB / p.path.lstrip("/")
        if not f.is_file():
            errs.append(f"{where}.image.{key}: file {f.relative_to(ROOT)} is not in the repo (the image must ship with the site)")
            continue
        size = f.stat().st_size
        if size > MAX_IMG_BYTES:
            errs.append(f"{where}.image.{key}: {size // 1024} KB, limit {MAX_IMG_BYTES // 1024} KB")
        data = f.read_bytes()[:32]
        if data[:8] == b"\x89PNG\r\n\x1a\n":
            w, h = struct.unpack(">II", data[16:24])
            if key == "url" and (img.get("w"), img.get("h")) != (w, h):
                errs.append(f"{where}.image: w/h {img.get('w')}x{img.get('h')} do not match the file {w}x{h}")
        elif key == "url" and not (f.suffix.lower() in (".webp", ".jpg", ".jpeg")):
            errs.append(f"{where}.image.{key}: only png, webp or jpg")
    for k in ("w", "h"):
        v = img.get(k)
        if not isinstance(v, int) or isinstance(v, bool) or not 16 <= v <= MAX_IMG_SIDE:
            errs.append(f"{where}.image.{k}: integer 16..{MAX_IMG_SIDE} required")
    check_texts(img.get("alt"), "alt", LIMITS["alt"], f"{where}.image", errs, warns, allow_name=False)


def check_button(btn, where, errs, warns):
    if not isinstance(btn, dict):
        errs.append(f"{where}.button: not an object")
        return
    for k in btn:
        if k not in {"label", "action", "target"}:
            errs.append(f"{where}.button.{k}: unknown field")
    check_texts(btn.get("label"), "label", LIMITS["label"], f"{where}.button", errs, warns)
    action, target = btn.get("action"), btn.get("target")
    if action not in ACTIONS:
        errs.append(f"{where}.button.action: must be one of {sorted(ACTIONS)}")
    elif not isinstance(target, str):
        errs.append(f"{where}.button.target: missing")
    elif action == "url":
        check_https(target, HOSTS, f"{where}.button.target", errs)
    elif action == "play":
        if not (PLAY_PKG_RE.match(target) or check_https(target, {"play.google.com"}, f"{where}.button.target", [])):
            errs.append(f"{where}.button.target: a package id or an https://play.google.com link")
    elif action == "screen" and target not in ROUTES:
        errs.append(f"{where}.button.target: route must be one of {sorted(ROUTES)} (the app's list)")


def check_item(it, idx, ids, errs, warns):
    where = f"items[{idx}]"
    if not isinstance(it, dict):
        errs.append(f"{where}: not an object")
        return
    for k in it:
        if k not in {"id", "start", "end", "minApp", "maxApp", "title", "body", "image", "button"}:
            errs.append(f"{where}.{k}: unknown field")
    i = it.get("id")
    if not isinstance(i, str) or not ID_RE.match(i):
        errs.append(f"{where}.id: 1-40 chars a-z 0-9 '-' required")
    elif i in ids:
        errs.append(f"{where}.id: duplicate {i!r}")
    else:
        ids.add(i)
    s, e = parse_date(it.get("start")), parse_date(it.get("end"))
    if not s or not e:
        errs.append(f"{where}: start/end must be UTC like 2026-12-20T00:00:00Z")
    elif e <= s:
        errs.append(f"{where}: end must be after start")
    elif e < datetime.now(timezone.utc).replace(tzinfo=None):
        warns.append(f"{where}: already expired ({it['end']})")
    for k in ("minApp", "maxApp"):
        if k in it and not (isinstance(it[k], str) and VER_RE.match(it[k])):
            errs.append(f"{where}.{k}: x.y.z expected")
    if VER_RE.match(str(it.get("minApp", ""))) and VER_RE.match(str(it.get("maxApp", ""))):
        if tuple(map(int, it["minApp"].split("."))) > tuple(map(int, it["maxApp"].split("."))):
            errs.append(f"{where}: minApp is greater than maxApp")
    check_texts(it.get("title"), "title", LIMITS["title"], where, errs, warns)
    check_texts(it.get("body"), "body", LIMITS["body"], where, errs, warns)
    if "image" in it:
        check_image(it["image"], where, errs, warns)
    if "button" in it:
        check_button(it["button"], where, errs, warns)
    known_window_issues(it, where, warns)


# Defects of the notice window in app 1.2.0 (release, 07.12), fixed in 1.3.0; until then a notice must work around them.
SHORT_BODY_WITH_IMAGE = 110  # chars: with a picture the window shows only ~3 lines, the rest hides behind a silent scroll


def known_window_issues(it, where, warns):
    texts = [it.get("title"), it.get("body")] + [(it.get("button") or {}).get("label"), (it.get("image") or {}).get("alt")]
    partial = [m for m in texts if isinstance(m, dict) and m and any(k not in m for k in NON_EN)]
    if partial:
        warns.append(f"{where}: not all 15 languages in every text -> on fallback to English the 'Understood' button stays in the "
                     f"app language and the window is mixed (app 1.2.0 issue; give all 15 languages)")
    body = it.get("body")
    if isinstance(it.get("image"), dict) and isinstance(body, dict):
        long_ = [k for k, v in body.items() if isinstance(v, (str, dict))
                 and max([len(s) for s in ([v] if isinstance(v, str) else v.values()) if isinstance(s, str)] or [0]) > SHORT_BODY_WITH_IMAGE]
        if long_:
            warns.append(f"{where}: image + body longer than {SHORT_BODY_WITH_IMAGE} chars in {long_}: the window shows ~3 lines, "
                         f"the rest is hidden behind a silent scroll (app 1.2.0 issue; shorten the text or drop the image)")


def check_file(path):
    errs, warns = [], []
    try:
        raw = path.read_text(encoding="utf-8")
        doc = json.loads(raw)
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as ex:
        return [f"cannot read/parse: {ex}"], []
    if not isinstance(doc, dict) or doc.get("version") != 1 or not isinstance(doc.get("items"), list):
        return ['top level must be {"version": 1, "items": [...]}'], []
    for k in doc:
        if k not in {"version", "items"}:
            errs.append(f"{k}: unknown top-level field")
    if len(doc["items"]) > MAX_ITEMS:
        errs.append(f"{len(doc['items'])} items, limit {MAX_ITEMS}")
    ids = set()
    for idx, it in enumerate(doc["items"]):
        check_item(it, idx, ids, errs, warns)
    if len(raw.encode("utf-8")) > 200 * 1024:
        errs.append("file is larger than 200 KB")
    return errs, warns


def main():
    bad = False
    for name in FILES:
        path = NOTICES / name
        if not path.is_file():
            print(f"[FAIL] {name}: file is missing")
            bad = True
            continue
        errs, warns = check_file(path)
        for w in warns:
            print(f"[warn] {name}: {w}")
        for e in errs:
            print(f"[FAIL] {name}: {e}")
        if not errs:
            print(f"[ok]   {name}")
        bad = bad or bool(errs)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
