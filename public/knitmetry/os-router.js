/* Platform detection + UTM + Google Play links for /knitmetry. */
(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m; else root.KMRouter = m;
})(this, function () {
  var PKG = 'com.mobeos.knitmetry', KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
  /** lowercase, only [a-z0-9_-], up to 64 chars; other characters are dropped */
  function clean(v) { return String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 64); }
  function parseUtm(search) {
    var p = new URLSearchParams(search || ''), out = {};
    KEYS.forEach(function (k) { var v = clean(p.get(k)); if (v) out[k] = v; });
    if (!out.utm_source) out.utm_source = 'fb_organic';
    return out;
  }
  function referrer(utm) { return KEYS.filter(function (k) { return utm[k]; }).map(function (k) { return k + '=' + utm[k]; }).join('&'); }
  function playUrl(utm) {
    return 'https://play.google.com/store/apps/details?id=' + PKG + '&referrer=' + encodeURIComponent(referrer(utm));
  }
  function intentUrl(utm) {
    return 'intent://details?id=' + PKG + '&referrer=' + encodeURIComponent(referrer(utm)) +
      '#Intent;scheme=market;package=com.android.vending;S.browser_fallback_url=' +
      encodeURIComponent(playUrl(utm)) + ';end';
  }
  function platform(ua, plat, touch) {
    ua = ua || '';
    if (/iPhone|iPad|iPod/.test(ua) || (plat === 'MacIntel' && touch > 1)) return 'ios';
    if (/Android/i.test(ua)) return 'android';
    return 'desktop';
  }
  /** this page's address with the same UTM (for the desktop QR) */
  function pageUrl(origin, pathname, utm, lang) {
    var q = KEYS.filter(function (k) { return utm[k]; }).map(function (k) { return k + '=' + utm[k]; });
    if (lang) q.unshift('lang=' + clean(lang));
    return origin + pathname + (q.length ? '?' + q.join('&') : '');
  }
  return { PKG: PKG, clean: clean, parseUtm: parseUtm, referrer: referrer, playUrl: playUrl,
           intentUrl: intentUrl, platform: platform, pageUrl: pageUrl };
});
