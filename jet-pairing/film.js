/* Interactive film of web_viewer.html: the states of film.json, chosen with buttons, played, turned and zoomed together
   (WebGL 2, no library).
   Each state is an axisymmetric field s(x, r, t), given at N = 14 instants of two forcing periods (film_<state>.png).
   Pass 1 interpolates it in time with the N harmonics of the orbit. Pass 2 follows one ray per pixel: the rings are the
   surface s = LEVEL, and where the front half is cut away the plane of the cut shows s itself, transparent where it is
   weak. Without WebGL 2 the recorded movie stays. Levels and colours as in make_web_movie.py. */
(function () {
  'use strict';
  const BASE = '/jet-pairing/', N = 14, H = 80, LOOP = 4000;        /* instants, points per diameter, ms for two periods */
  const $ = (id) => document.getElementById('jp-' + id), box = $('filmbox'), canvas = $('canvas'), video = $('film');
  const HOME = { yaw: -0.25, pitch: 0.2, zoom: 1, x: 6.75 };
  const view = Object.assign({}, HOME);
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, time = 0, cut = true, dirty = true, visible = true, scale = 0;

  const VS = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
  const TIME = `#version 300 es
precision highp float; precision highp sampler2DArray;
uniform sampler2DArray A; uniform float w[${N}]; out vec4 o;
void main() { float s = 0.0; for (int k = 0; k < ${N}; k++) s += w[k] * texelFetch(A, ivec3(ivec2(gl_FragCoord.xy), k), 0).r; o = vec4(clamp(s, 0.0, 1.0)); }`;
  const DRAW = `#version 300 es
precision highp float;
uniform sampler2D F; uniform vec2 n, size, origin; uniform vec3 eye, ex, ey, ez; uniform float tx, zp; uniform bool cut;
out vec4 o;
const float LEVEL = 0.74, LO = 0.30, HI = 0.72;
float at(float x, float r) { return texture(F, vec2((x * ${H}.0 + 0.5) / n.x, (r * ${H}.0 + 0.5) / n.y)).r; }
float f(vec3 p) { return at(p.x, length(p.yz)); }
vec3 ramp(float v) {
  vec3 a = vec3(1.0), b = vec3(0.725, 0.776, 0.827), c = vec3(0.294, 0.380, 0.471), d = vec3(0.063, 0.110, 0.169);
  v = clamp(v, 0.0, 1.0) * 3.0; return v < 1.0 ? mix(a, b, v) : v < 2.0 ? mix(b, c, v - 1.0) : mix(c, d, v - 2.0);
}
void main() {
  float L = (n.x - 1.0) / ${H}.0, R = (n.y - 1.0) / ${H}.0;
  vec2 q = ((gl_FragCoord.xy - origin) / size * 2.0 - 1.0) * vec2(1.0, size.y / size.x) * tx;
  vec3 d = normalize(ez + q.x * ex + q.y * ey), col = vec3(1.0);
  float a = dot(d.yz, d.yz), b = dot(eye.yz, d.yz), c = dot(eye.yz, eye.yz) - R * R, D = b * b - a * c;
  if (D > 0.0 && a > 1e-9) {
    float h = sqrt(D), t0 = max((-b - h) / a, 0.0), t1 = (-b + h) / a, ux = abs(d.x) < 1e-6 ? 1e-6 : d.x;
    float s0 = -eye.x / ux, s1 = (L - eye.x) / ux; t0 = max(t0, min(s0, s1)); t1 = min(t1, max(s0, s1));
    if (t1 > t0) {
      vec4 slice = vec4(0.0); bool front = false;
      if (cut) {
        float uz = abs(d.z) < 1e-6 ? -1e-6 : d.z, tp = -eye.z / uz;
        if (tp > t0 && tp < t1) {
          vec3 p = eye + tp * d; float s = f(p);
          slice = vec4(ramp((s - LO) / (1.0 - LO)), clamp((s - LO) / (HI - LO), 0.0, 1.0) * smoothstep(L, L - 0.7, p.x));
        }
        front = uz < 0.0; if (front) t0 = max(t0, tp); else t1 = min(t1, tp);
      }
      bool hit = false; vec3 ring = vec3(1.0);
      if (t1 > t0 && !(front && slice.a > 0.995)) {
        float m = clamp(ceil((t1 - t0) / 0.022), 8.0, 420.0), dt = (t1 - t0) / m, t = t0, v = f(eye + t * d);
        for (int i = 0; i < 420; i++) {
          if (float(i) >= m) break;
          float u = t + dt, w = f(eye + u * d);
          if (v < LEVEL && w >= LEVEL) {
            float lo = t, hi = u; for (int j = 0; j < 7; j++) { float g = 0.5 * (lo + hi); if (f(eye + g * d) < LEVEL) lo = g; else hi = g; }
            vec3 p = eye + hi * d; float r = max(length(p.yz), 1e-4), e = 0.03;
            float gx = at(p.x + e, r) - at(p.x - e, r), gr = at(p.x, r + e) - at(p.x, r - e);
            vec3 g = -normalize(vec3(gx, gr * p.yz / r) + 1e-6); if (dot(g, d) > 0.0) g = -g;
            vec3 key = normalize(-0.8 * ez + 0.55 * ey - 0.35 * ex), base = mix(vec3(0.435, 0.561, 0.682), vec3(0.957, 0.447, 0.188), smoothstep(-0.45, 0.45, p.x - zp));
            float li = 0.30 + 0.78 * max(dot(g, key), 0.0), sp = 0.22 * pow(max(dot(reflect(d, g), key), 0.0), 22.0);
            ring = mix(vec3(1.0), min(base * li + sp, 1.0), smoothstep(L, L - 0.7, p.x)); hit = true; break;
          }
          t = u; v = w;
        }
      }
      col = hit ? ring : col;
      if (front || !hit) col = mix(col, slice.rgb, slice.a);
    }
  }
  o = vec4(col, 1.0);
}`;

  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  const recorded = (why) => { if (why) console.warn('interactive film:', why); box.classList.remove('live'); document.body.dataset.jpFilm = 'video'; if (video.paused && playing) video.play().catch(() => {}); };
  if (!gl) return recorded('');
  const half = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');

  function program(fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return { p, u: (name) => gl.getUniformLocation(p, name) };
  }
  function texture(target, filter) { const t = gl.createTexture(); gl.bindTexture(target, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(target, k, v); return t; }

  async function load({ name, zp }) {
    const im = new Image(); im.src = BASE + 'film_' + name + '.png'; await im.decode();
    const W = im.naturalWidth, h = im.naturalHeight / N, c = document.createElement('canvas'); c.width = W; c.height = im.naturalHeight;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
    const px = g.getImageData(0, 0, W, c.height).data, s = new Uint8Array(W * c.height); for (let i = 0; i < s.length; i++) s[i] = px[4 * i];
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const all = texture(gl.TEXTURE_2D_ARRAY, gl.NEAREST); gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.R8, W, h, N, 0, gl.RED, gl.UNSIGNED_BYTE, s);
    const now = texture(gl.TEXTURE_2D, gl.LINEAR); if (half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, W, h, 0, gl.RED, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, now, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer');
    return { all, now, fb, W, h, zp };
  }
  /* weights of the trigonometric interpolant through N equally spaced instants (N even) at t in [0, 1) */
  const weights = (t) => Float32Array.from({ length: N }, (_, k) => { const a = 2 * Math.PI * (t - k / N); let s = 1 + Math.cos(N / 2 * a); for (let m = 1; m < N / 2; m++) s += 2 * Math.cos(m * a); return s / N; });

  /* half the width of a row in diameters at zoom 1: the whole jet stays in sight at every angle */
  const reach = (aspect) => { const a = Math.abs(Math.sin(view.yaw)), b = Math.abs(Math.sin(view.pitch)); return Math.max(6.85 * Math.abs(Math.cos(view.yaw)) + 1.2 * a, (6.7 * a * b + 1.05) * aspect) * 1.03; };
  let last = 0, slow = 0, frames = 0;
  let T, P, S, all;                                                  /* S: the states shown, all: every state of film.json */
  const texts = { stable: 'stable', unstable: 'unstable' };
  function show(names) {                                            /* one row per chosen state, at least one */
    S = all.filter((s) => names.includes(s.name)); box.style.setProperty('--rows', S.length); box.dataset.rows = S.length;
    $('names').replaceChildren(...S.map((s) => { const e = document.createElement('span'), b = document.createElement('b'); b.textContent = s.name; e.append(b, ' ' + texts[s.kind]); return e; }));
    for (const b of $('choose').children) { const on = names.includes(b.value); b.setAttribute('aria-pressed', on); b.disabled = on && S.length === 1; }
    dirty = true;
  }
  function draw() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * [1, 0.75, 0.5, 0.33][scale], w = Math.max(2, Math.round(canvas.clientWidth * dpr)), h = Math.max(2, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const wt = weights(time), cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
    const back = [sy * cp, sp, cy * cp], dist = 32, eye = [view.x + dist * back[0], dist * back[1], dist * back[2]], k = S.length, row = h / k;
    const ex = [cy, 0, -sy], ey = [-sy * sp, cp, -cy * sp], ez = back.map((v) => -v);
    gl.useProgram(T.p); gl.uniform1fv(T.u('w'), wt); gl.activeTexture(gl.TEXTURE0);
    for (const s of S) { gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb); gl.viewport(0, 0, s.W, s.h); gl.bindTexture(gl.TEXTURE_2D_ARRAY, s.all); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(P.p);
    gl.uniform3fv(P.u('eye'), eye); gl.uniform3fv(P.u('ex'), ex); gl.uniform3fv(P.u('ey'), ey); gl.uniform3fv(P.u('ez'), ez); gl.uniform1i(P.u('cut'), cut ? 1 : 0); gl.uniform1f(P.u('tx'), reach(w / row) / dist / view.zoom);
    S.forEach((s, i) => { const y0 = Math.round((k - 1 - i) * row), y1 = Math.round((k - i) * row); gl.viewport(0, y0, w, y1 - y0); gl.uniform2f(P.u('origin'), 0, y0); gl.uniform2f(P.u('size'), w, y1 - y0); gl.uniform2f(P.u('n'), s.W, s.h); gl.uniform1f(P.u('zp'), s.zp); gl.bindTexture(gl.TEXTURE_2D, s.now); gl.drawArrays(gl.TRIANGLES, 0, 3); });
  }

  function loop(now) {
    requestAnimationFrame(loop); const gap = now - last; last = now;
    if (!visible) return;
    if (playing) { time = (time + Math.min(gap, 250) / LOOP) % 1; $('time').value = (2 * time).toFixed(2); dirty = true; }
    if (!dirty) return; dirty = false;
    if (playing && gap < 1000) { slow = 0.9 * slow + 0.1 * gap; if (++frames > 25 && slow > 45 && scale < 3) { scale++; frames = 0; slow = 0; } }     /* fewer pixels on a slow computer */
    draw(); box.dataset.frames = (+box.dataset.frames || 0) + 1;
  }

  function controls() {
    const set = (p) => { playing = p; $('play').textContent = p ? 'Pause' : 'Play'; $('play').setAttribute('aria-label', p ? 'Pause' : 'Play'); slow = frames = 0; };
    set(playing); $('play').onclick = () => set(!playing);
    $('time').oninput = (e) => { set(false); time = (e.target.value / 2) % 1; dirty = true; };
    $('cut').onchange = (e) => { cut = e.target.checked; dirty = true; };
    $('home').onclick = () => { Object.assign(view, HOME); dirty = true; };
    let from = null, zoom = false;
    canvas.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; zoom = true; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (!from) return; view.yaw -= (e.clientX - from[0]) * 0.006; view.pitch = Math.max(-1.5, Math.min(1.5, view.pitch + (e.clientY - from[1]) * 0.006)); from = [e.clientX, e.clientY]; dirty = true; });
    for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, () => { from = null; });
    canvas.addEventListener('pointerleave', () => { if (!from) zoom = false; });
    canvas.addEventListener('wheel', (e) => {                     /* zoom on the place under the pointer, after a click */
      if (!zoom) return; e.preventDefault();
      const c = canvas.getBoundingClientRect(), p = ((e.clientX - c.left) / c.width * 2 - 1) * reach(c.width / c.height * S.length) * Math.sign(Math.cos(view.yaw)) * Math.min(3, 1 / Math.max(0.33, Math.abs(Math.cos(view.yaw)))), z = Math.max(1, Math.min(8, view.zoom * Math.exp(-e.deltaY * 0.002)));
      view.x = Math.max(0, Math.min(13.4, view.x + p / view.zoom - p / z)); view.zoom = z; if (z === 1) view.x = HOME.x; dirty = true;
    }, { passive: false });
    canvas.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (e.key === ' ') { e.preventDefault(); set(!playing); } else if (d) { e.preventDefault(); view.yaw += 0.1 * d[0]; view.pitch = Math.max(-1.5, Math.min(1.5, view.pitch + 0.1 * d[1])); dirty = true; } });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); visible = false; recorded('context lost'); });
    new ResizeObserver(() => { dirty = true; }).observe(canvas);
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; dirty = true; }).observe(canvas);
  }

  (async () => {
    T = program(TIME); P = program(DRAW);
    const list = await (await fetch(BASE + 'film.json')).json(); all = await Promise.all(list.map(async (s) => Object.assign(await load(s), s)));
    for (const s of all) { const b = document.createElement('button'); b.type = 'button'; b.value = b.textContent = s.name; b.title = s.kind; b.onclick = () => { const now = S.map((x) => x.name); show(now.includes(s.name) ? now.filter((x) => x !== s.name) : now.concat(s.name)); }; $('choose').append(b); }
    show(all.map((s) => s.name)); box.classList.add('live'); video.pause(); draw(); if (gl.getError() !== gl.NO_ERROR) throw new Error('WebGL error');
    controls(); requestAnimationFrame((t) => { last = t; loop(t); }); document.body.dataset.jpFilm = 'live';
  })().catch((e) => recorded(e));
})();
