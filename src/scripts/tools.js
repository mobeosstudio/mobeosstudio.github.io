// Client side of the Tools page: tabs, unit switch, live results. No cookies, no storage, no network.
import { makeFormat } from '../engine/appToolsFormat.js';

const root = document.querySelector('[data-tools]');
if (root) {
  const lang = document.documentElement.lang || 'en';
  const dict = JSON.parse(document.getElementById('tools-dict').textContent);
  const f = makeFormat(dict, lang);
  let units = root.querySelector('input[name="units"]:checked')?.value || 'metric';

  const val = (tool, id) => root.querySelector(`#${tool}-${id}`)?.value ?? '';
  const calc = {
    gauge: () => f.gaugeLines(val('gauge', 'st'), val('gauge', 'w'), val('gauge', 'rows'), val('gauge', 'h'), units),
    rescale: () => f.rescaleLines(val('rescale', 'count'), val('rescale', 'from'), val('rescale', 'to')),
    even: () => f.evenLines(val('even', 'from'), val('even', 'to')),
    yarn: () => f.yarnLines(val('yarn', 'grams'), val('yarn', 'sw'), val('yarn', 'sh'), val('yarn', 'aw'), val('yarn', 'ah'), val('yarn', 'metres'), units),
  };

  const el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };

  function render(tool) {
    const box = root.querySelector(`[data-result="${tool}"]`);
    const lines = calc[tool]();
    box.replaceChildren();
    box.classList.toggle('has', !!lines);
    if (!lines) { box.append(el('p', dict.toolsFill, 'muted')); return; }
    box.append(el('h2', dict.toolsResult));
    for (const l of lines) box.append(el('p', l));
  }
  const renderAll = () => { for (const t of Object.keys(calc)) render(t); };

  function relabel() {
    const params = { u: f.unitWord(units), per: f.perWord(units) };
    for (const lab of root.querySelectorAll('[data-k]')) {
      const key = units === 'imperial' && lab.dataset.kImperial ? lab.dataset.kImperial : lab.dataset.k;
      lab.textContent = f.th(key, params);
    }
  }

  // inputs and units
  root.addEventListener('input', (e) => {
    const panel = e.target.closest('[data-panel]');
    if (panel) render(panel.dataset.panel);
  });
  for (const r of root.querySelectorAll('input[name="units"]')) {
    r.addEventListener('change', () => { if (r.checked) { units = r.value; relabel(); renderAll(); } });
  }

  relabel();
  renderAll(); // browsers may restore typed values after a reload

  // tabs (all panels stay in the page, so typed values survive switching tools)
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  function select(tab, focus) {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      root.querySelector(`#${t.getAttribute('aria-controls')}`).hidden = !on;
    }
    if (focus) tab.focus();
  }
  for (const t of tabs) {
    t.addEventListener('click', () => select(t, false));
    t.addEventListener('keydown', (e) => {
      const i = tabs.indexOf(t);
      const to = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? tabs[(i + 1) % tabs.length]
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? tabs[(i - 1 + tabs.length) % tabs.length]
          : e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs[tabs.length - 1] : null;
      if (to) { e.preventDefault(); select(to, true); }
    });
  }
}
