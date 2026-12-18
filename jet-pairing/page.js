/* Script of web_viewer.html. A file of its own, because the site joins the lines of its HTML pages in production,
   which turns everything after a line comment into a comment. */
if (matchMedia('(prefers-reduced-motion: reduce)').matches) { const f = document.getElementById('jp-film'); f.autoplay = false; f.pause(); }
(async function () {
  const BASE = '/jet-pairing/', $ = (id) => document.getElementById('jp-' + id), NS = 'http://www.w3.org/2000/svg';
  const B = await (await fetch(BASE + 'branch.json')).json();
  const order = ['S3', 'U2', 'S2', 'U1', 'S1', 'P1', 'T'], stable = (s) => s === 'T' || s[0] === 'S';
  const one = (v) => (Math.round(v * 10 + 1e-6) / 10).toFixed(1);   // 9.95 is 10.0, as in the paper
  const name = (s) => s === 'T' ? 'Unpaired' : s;

  // ---- the branch
  const X = (z) => 60 + (z - 4.4) / (14.4 - 4.4) * 920, Y = (v) => 22 + (4.2 - v) / 7.2 * 236, svg = $('chart');
  const el = (tag, at, text) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (text) e.textContent = text; svg.appendChild(e); return e; };
  const label = { 'font-size': 14, fill: '#40596a' };
  el('clipPath', { id: 'jp-clip' }).appendChild(Object.assign(document.createElementNS(NS, 'rect'))); 
  const rc = svg.querySelector('#jp-clip rect'); for (const [k, v] of Object.entries({ x: 60, y: 14, width: 920, height: 246 })) rc.setAttribute(k, v);
  for (const v of [-2, 0, 2, 4]) { el('line', { x1: 60, x2: 980, y1: Y(v), y2: Y(v), stroke: '#e6edf1' }); el('text', { x: 52, y: Y(v) + 5, 'text-anchor': 'end', ...label }, String(v).replace('-', '\u2212')); }
  for (let z = 5; z <= 14; z++) el('text', { x: X(z), y: 277, 'text-anchor': 'middle', ...label }, z);
  el('text', { x: 520, y: 308, 'text-anchor': 'middle', ...label }, 'Pairing location, jet diameters from the nozzle');
  const yl = el('text', { transform: 'translate(16 140) rotate(-90)', 'text-anchor': 'middle', ...label }, 'Re \u2212 Re'); const sub = document.createElementNS(NS, 'tspan'); sub.setAttribute('dy', 4); sub.setAttribute('font-size', 10); sub.textContent = 'c'; yl.appendChild(sub);
  el('line', { x1: 60, x2: 980, y1: Y(B.cut), y2: Y(B.cut), stroke: '#40596a', 'stroke-dasharray': '2 4' });
  for (const s of B.segments) el('polyline', { points: s.p.map((q) => X(q[0]).toFixed(1) + ',' + Y(q[1]).toFixed(1)).join(' '), fill: 'none', stroke: s.kind === 'none' ? '#8a9aa6' : '#15364d', 'stroke-width': s.kind === 'none' ? 1.2 : 2.4, 'stroke-dasharray': s.kind === 'unstable' ? '7 5' : 'none', 'clip-path': 'url(#jp-clip)' });
  el('line', { x1: 690, x2: 724, y1: 34, y2: 34, stroke: '#15364d', 'stroke-width': 2.4 }); el('text', { x: 732, y: 40, ...label }, 'stable');
  el('line', { x1: 830, x2: 864, y1: 34, y2: 34, stroke: '#15364d', 'stroke-width': 2.4, 'stroke-dasharray': '7 5' }); el('text', { x: 872, y: 40, ...label }, 'unstable');
  const dot = {}, btn = {};
  for (const s of order) {
    const b = btn[s] = document.createElement('button'); b.type = 'button'; b.textContent = name(s) + (stable(s) ? '' : ' (unstable)'); b.onclick = () => show(s); $('states').appendChild(b);
    if (s === 'T') continue;
    el('text', { x: X(B.zp[s]) + 12, y: Y(B.cut) + (s[0] === 'S' ? -11 : 24), 'font-size': 15, 'font-weight': 700, fill: '#15364d', stroke: '#fff', 'stroke-width': 4, 'paint-order': 'stroke' }, s);
    dot[s] = el('circle', { cx: X(B.zp[s]), cy: Y(B.cut), r: 7, fill: stable(s) ? '#15364d' : '#fff', stroke: '#15364d', 'stroke-width': 2.4 });
    const hit = el('circle', { cx: X(B.zp[s]), cy: Y(B.cut), r: 20, fill: 'transparent', style: 'cursor:pointer' }); hit.addEventListener('click', () => show(s));
    const t = document.createElementNS(NS, 'title'); t.textContent = s + (stable(s) ? ', stable' : ', unstable') + ', pairing location ' + one(B.zp[s]); hit.appendChild(t);
  }

  // ---- the 3-D views: one vtk.js window per state, loaded when first shown; the camera goes along
  const view = $('view'), win = {}; let cur = null, dir = null, zoom = false;
  view.addEventListener('wheel', (e) => { if (!zoom) e.stopPropagation(); }, { capture: true, passive: true });
  view.addEventListener('pointerdown', () => { zoom = true; }); view.addEventListener('pointerleave', () => { zoom = false; });
  const scene = (s) => win[s].rw.getRenderers().find((r) => r.getViewProps().length);   // the viewer also has an empty one
  const camera = (s) => scene(s).getActiveCamera();
  const get = (c) => ({ p: c.getPosition(), f: c.getFocalPoint(), u: c.getViewUp() });
  function put(s, c) { const a = camera(s); a.setPosition(...c.p); a.setFocalPoint(...c.f); a.setViewUp(...c.u); scene(s).resetCameraClippingRange(); win[s].rw.render(); }
  function load(s) {
    const d = document.createElement('div'); d.className = 'scene'; view.prepend(d);
    win[s] = { d }; OfflineLocalView.load(d, { fileURL: BASE + s + '.vtksz' }); win[s].rw = window.global.renderWindow;
    return win[s].ready = new Promise((ok, no) => { const t0 = Date.now(); (function poll() { if (scene(s)) return requestAnimationFrame(ok); if (Date.now() - t0 > 60000) return no(new Error('timeout')); setTimeout(poll, 60); })(); });
  }
  // Same direction for every screen; the distance makes the street (z = 0 to 14) fill the width.
  function fit(s) {
    const c = get(camera(s)), d = c.p.map((v, i) => v - c.f[i]), n = Math.hypot(...d), h = Math.tan(camera(s).getViewAngle() * Math.PI / 360);
    const f = [6.9, 0, 0], L = Math.max(7.4 / (h * view.clientWidth / view.clientHeight), 2.4 / h) + 1.2;
    return { p: f.map((v, i) => v + d[i] / n * L), f, u: c.u };
  }
  async function show(s) {
    const from = cur; cur = s;
    for (const k of order) { btn[k].setAttribute('aria-pressed', k === s); if (dot[k]) { dot[k].setAttribute('r', k === s ? 10 : 7); dot[k].setAttribute('stroke', k === s ? '#f47230' : '#15364d'); } }
    $('info').innerHTML = s === 'T' ? '<b>Unpaired street</b>, stable: the rings do not merge.' : '<b>' + s + '</b>, ' + (stable(s) ? 'stable' : 'unstable') + ': pairing location ' + one(B.zp[s]) + ' diameters.';
    const note = $('note'); 
    try {
      const keep = from && win[from] && win[from].done ? get(camera(from)) : null;
      if (!win[s]) { note.textContent = 'Loading\u2026'; load(s); }
      await win[s].ready; win[s].done = true; if (!dir) dir = get(camera(s));
      if (cur !== s) return;
      put(s, keep || fit(s));
      for (const k in win) win[k].d.classList.toggle('on', k === s);
      note.textContent = 'Drag to rotate. Click, then scroll to zoom.'; document.body.dataset.jpReady = s;
    } catch (e) {
      console.error('3-D view:', e);
      const i = document.createElement('img'); i.src = BASE + s + '.still.png'; i.alt = 'Vortex rings of state ' + name(s); if (win[s]) { win[s].d.replaceChildren(i); for (const k in win) win[k].d.classList.toggle('on', k === s); }
      note.textContent = 'The 3-D view could not start; this is a still image.'; document.body.dataset.jpReady = 'still';
    }
  }
  $('reset').onclick = () => { if (cur && win[cur] && win[cur].done) { put(cur, dir); put(cur, fit(cur)); } };
  let width = view.clientWidth;                  // a new width (rotated phone) frames the street again
  new ResizeObserver(() => { if (view.clientWidth !== width) { width = view.clientWidth; if (cur && win[cur] && win[cur].done) requestAnimationFrame(() => put(cur, fit(cur))); } }).observe(view);
  window.jpShow = show; const h = location.hash.slice(1); show(order.includes(h) ? h : 'S2');
})();
