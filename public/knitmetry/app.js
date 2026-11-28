/* /knitmetry: language, platform blocks, links, calculator, cookie-less events, iOS email list. */
(function () {
  'use strict';
  // nb, nl texts are ready in i18n.json but go live only with app 1.1.0: add them here AND in build_static.py NAMES
  var V = '1', LANGS = ['en', 'ru', 'uk', 'de', 'es', 'fr', 'it', 'pl', 'pt'];
  var R = window.KMRouter, C = window.KMCalc;
  var $ = function (id) { return document.getElementById(id); };
  var utm = R.parseUtm(location.search);
  var plat = R.platform(navigator.userAgent, navigator.platform, navigator.maxTouchPoints || 0);
  var S = { lang: 'en', t: {}, all: null, cfg: {} };

  function pickLang() {
    var q = new URLSearchParams(location.search).get('lang');
    q = R.clean(q).split('-')[0];
    if (LANGS.indexOf(q) >= 0) return q;
    var nav = ((navigator.languages && navigator.languages[0]) || navigator.language || 'en').toLowerCase().split('-')[0];
    return LANGS.indexOf(nav) >= 0 ? nav : 'en';
  }

  /* events without cookies or ids: one anonymous beacon per event, counted on the server by day */
  function track(name, extra) {
    var url = S.cfg.eventsUrl;
    if (!url || !navigator.sendBeacon) return;
    var body = { e: name, l: S.lang, p: plat, c: utm.utm_campaign || '', t: utm.utm_content || '', s: utm.utm_source };
    try { navigator.sendBeacon(url, new Blob([JSON.stringify(Object.assign(body, extra || {}))], { type: 'text/plain' })); } catch (e) { /* ignore */ }
  }

  function applyLang() {
    var t = S.t = S.all[S.lang];
    document.documentElement.lang = S.lang;
    document.title = t.title;
    Array.prototype.forEach.call(document.querySelectorAll('[data-t]'), function (el) { el.textContent = t[el.getAttribute('data-t')]; });
    document.querySelector('[data-h]').innerHTML = t.h1;
    var guide = S.cfg.guideReady && (S.cfg.guideLangs || []).indexOf(S.lang) >= 0;
    $('iosp').textContent = guide ? t.ios_p : t.ios_p0;
    $('consenttxt').textContent = guide ? t.ios_consent : t.ios_consent0;
    if ($('res').dataset.s) showResult();
  }

  function setupLinks() {
    var play = $('play');
    play.href = plat === 'android' ? R.intentUrl(utm) : R.playUrl(utm);
    play.addEventListener('click', function () { track('play_click'); });
  }

  function applyCfg() { // iOS block extras that depend on config.json
    if (plat !== 'ios') return;
    if (S.cfg.leadUrl) { $('leadform').hidden = false; $('iossoon').hidden = true; }
    if (S.cfg.fbPageUrl) { var a = $('fb'); a.href = S.cfg.fbPageUrl; a.hidden = false; }
  }

  function setupPlatform() {
    if (plat === 'ios') {
      $('ios').hidden = false; $('play').hidden = true;
      return;
    }
    if (plat === 'desktop') {
      $('desk').hidden = false;
      var s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';
      s.integrity = 'sha384-mZT2gIty7ZDdOGkxfP6joZcYdMW1Jvj9dRlfpTmaJAKKXTqzygtB22k7FLe+KZC1';
      s.crossOrigin = 'anonymous';
      s.onload = function () { drawQr(R.pageUrl(location.origin, location.pathname, utm, S.lang)); };
      document.body.appendChild(s);
    }
  }

  function drawQr(url) {
    var q = window.qrcode(0, 'M'); q.addData(url); q.make();
    var n = q.getModuleCount(), cv = $('qr'), px = Math.floor(cv.width / (n + 2)), off = Math.floor((cv.width - px * n) / 2);
    var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#000';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect(off + c * px, off + r * px, px, px);
    cv.hidden = false;
  }

  function showResult() {
    var el = $('res'), d = JSON.parse(el.dataset.s);
    if (d.error) { el.className = 'res err'; el.textContent = S.t['e_' + d.error]; $('cta').hidden = true; return; }
    el.className = 'res';
    el.innerHTML = S.t.res.replace('{s}', d.stitches).replace('{r}', d.rows);
    $('cta').hidden = false;
  }

  function setupCalc() {
    $('go').addEventListener('click', function () {
      var unit = document.querySelector('input[name=u]:checked').value;
      var r = C.calc(unit, $('gs').value, $('gr').value, $('w').value, $('l').value);
      $('res').dataset.s = JSON.stringify(r);
      showResult();
      if (!r.error) track('calc', { u: unit });
    });
  }

  function setupLead() {
    $('leadform').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var m = $('mail').value.trim(), msg = $('leadmsg'); $('mail').removeAttribute('aria-invalid');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m) || !$('consent').checked) { $('mail').setAttribute('aria-invalid', 'true'); $('mail').focus(); return; }
      var guide = !!(S.cfg.guideReady && (S.cfg.guideLangs || []).indexOf(S.lang) >= 0);
      fetch(S.cfg.leadUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ email: m, lang: S.lang, consent: true, guide: guide, c: utm.utm_campaign || '', t: utm.utm_content || '' }) })
        .then(function (r) { if (!r.ok) throw new Error(r.status); msg.textContent = S.t.ios_ok; $('mail').value = ''; track('lead'); })
        .catch(function () { msg.textContent = S.t.ios_fail; });
    });
  }

  function setupBeacon() {
    var tok = S.cfg.cfBeaconToken;
    if (!tok) return;
    var s = document.createElement('script');
    s.defer = true; s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    s.setAttribute('data-cf-beacon', JSON.stringify({ token: tok }));
    document.body.appendChild(s);
  }

  function init() {
    var sel = $('lang');
    S.lang = pickLang(); sel.value = S.lang;
    setupLinks(); setupPlatform();
    Promise.all([
      fetch('i18n.json?v=' + V).then(function (r) { return r.json(); }),
      fetch('config.json?v=' + V).then(function (r) { return r.json(); }).catch(function () { return {}; })
    ]).then(function (a) {
      S.all = a[0]; S.cfg = a[1];
      applyLang(); applyCfg(); setupCalc(); setupLead(); setupBeacon();
      sel.addEventListener('change', function () { S.lang = sel.value; applyLang(); });
      track('view');
    });
  }
  init();
})();
