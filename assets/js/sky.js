// Shared starfield. SpaceSky.draw() paints a seeded sky through any camera rotation;
// the #sky canvas (if present) uses it as a fixed backdrop for the whole page in the dark "space" theme.
window.SpaceSky = (() => {
  const TAU = 2 * Math.PI;
  const rnd = (s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)(20261129);
  const norm = v => { const l = Math.hypot(...v); return v.map(c => c / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const N = norm([.55, .8, .22]), U = norm(cross(N, [0, 0, 1])), V = cross(N, U); // galactic plane
  const onSphere = () => { const z = rnd() * 2 - 1, t = rnd() * TAU, r = Math.sqrt(1 - z * z); return [r * Math.cos(t), r * Math.sin(t), z]; };
  const inBand = spread => {
    const t = rnd() * TAU, g = (rnd() + rnd() + rnd() - 1.5) * spread;
    return norm([0, 1, 2].map(j => U[j] * Math.cos(t) + V[j] * Math.sin(t) + N[j] * g));
  };
  const TINT = ["#ffffff", "#ffffff", "#dfe8ff", "#c6d6ff", "#fff1d6", "#ffd9ae"];
  const stars = [], dust = [], nebulae = [];
  for (let i = 0; i < 3000; i++) {
    const big = rnd() < .012;
    stars.push({ v: onSphere(), r: big ? 1.3 + rnd() * 1.3 : .45 + Math.pow(rnd(), 2) * .7, a: big ? .8 + rnd() * .2 : .2 + rnd() * .6,
      c: TINT[(rnd() * TINT.length) | 0], ph: rnd() * TAU, sp: .6 + rnd() * 2.4 });
  }
  for (let i = 0; i < 6000; i++) dust.push({ v: inBand(.14), r: .6 + rnd() * .6, a: .06 + rnd() * .18 });
  const NEB = ["rgba(110,130,255,", "rgba(170,110,255,", "rgba(255,120,170,", "rgba(80,190,230,", "rgba(140,160,255,"];
  for (let i = 0; i < 14; i++) nebulae.push({ v: i < 11 ? inBand(.07) : onSphere(), r: .14 + rnd() * .24, a: .05 + rnd() * .09,
    c: NEB[(rnd() * NEB.length) | 0] });

  // rot(x, y, z) -> [screen x, screen y, depth towards viewer]; the far hemisphere is drawn (gnomonic projection).
  function draw(ctx, w, h, rot, sec, still) {
    const S = Math.max(w, h) * .62, ox = w / 2, oy = h / 2;
    const proj = v => {
      const [a, b, d] = rot(v[0], v[1], v[2]);
      if (d > -.2) return null;
      const s = -1 / d;
      return [ox + a * s * S, oy + b * s * S, s];
    };
    ctx.globalCompositeOperation = "lighter";
    for (const n of nebulae) {
      const q = proj(n.v);
      if (!q) continue;
      const r = n.r * S * Math.min(q[2], 1.6);
      if (q[0] < -r || q[0] > w + r || q[1] < -r || q[1] > h + r) continue;
      const g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], r);
      g.addColorStop(0, n.c + n.a + ")"); g.addColorStop(1, n.c + "0)");
      ctx.fillStyle = g; ctx.fillRect(q[0] - r, q[1] - r, 2 * r, 2 * r);
    }
    ctx.fillStyle = "#b9c6ff";
    for (const s of dust) {
      const q = proj(s.v);
      if (!q || q[0] < 0 || q[0] > w || q[1] < 0 || q[1] > h) continue;
      ctx.globalAlpha = s.a; ctx.fillRect(q[0], q[1], s.r, s.r);
    }
    for (const s of stars) {
      const q = proj(s.v);
      if (!q || q[0] < -4 || q[0] > w + 4 || q[1] < -4 || q[1] > h + 4) continue;
      const a = s.a * (still || s.r < .9 ? 1 : .72 + .28 * Math.sin(sec * s.sp + s.ph));
      ctx.fillStyle = s.c;
      if (s.r < 1.2) { ctx.globalAlpha = a; ctx.fillRect(q[0], q[1], s.r, s.r); continue; }
      ctx.globalAlpha = a * .12; ctx.beginPath(); ctx.arc(q[0], q[1], s.r * 2.6, 0, TAU); ctx.fill();
      ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(q[0], q[1], s.r * .75, 0, TAU); ctx.fill();
      if (s.r > 2.3) {
        ctx.globalAlpha = a * .35; ctx.fillRect(q[0] - s.r * 4, q[1] - .4, s.r * 8, .8); ctx.fillRect(q[0] - .4, q[1] - s.r * 4, .8, s.r * 8);
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  }

  const api = { draw, active: false };

  // ---- whole-page backdrop -------------------------------------------
  const cv = document.getElementById("sky");
  if (cv) {
    const ctx = cv.getContext("2d");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dark = matchMedia("(prefers-color-scheme: dark)");
    let W = 0, H = 0, bg = null, last = -1e9, queued = false;
    const t0 = performance.now();
    const isSpace = () => { const t = document.documentElement.dataset.theme; return t ? t === "dark" : dark.matches; };
    function size() {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bg = ctx.createRadialGradient(W / 2, -H * .1, 0, W / 2, H * .3, Math.max(W, H) * 1.1);
      bg.addColorStop(0, "#131b40"); bg.addColorStop(.45, "#070a18"); bg.addColorStop(1, "#020308");
    }
    function frame(ms) {
      const sec = ms / 1000, max = Math.max(1, document.documentElement.scrollHeight - H);
      const sc = Math.min(1, scrollY / max);
      // scrolling tilts the camera, so the sky drifts slower than the page (parallax); it also turns very slowly
      const yaw = -.6 + (reduce ? 0 : sec * .004), pitch = .15 + sc * .7;
      const cY = Math.cos(yaw), sY = Math.sin(yaw), cP = Math.cos(pitch), sP = Math.sin(pitch);
      const rot = (x, y, z) => { const x1 = x * cY - y * sY, y1 = x * sY + y * cY; return [x1, y1 * cP - z * sP, y1 * sP + z * cP]; };
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      draw(ctx, W, H, rot, sec, reduce);
    }
    const once = () => { if (queued || !api.active) return; queued = true; requestAnimationFrame(ms => { queued = false; frame(ms - t0); }); };
    function theme() { api.active = isSpace(); cv.hidden = !api.active; once(); }
    addEventListener("resize", () => { size(); once(); });
    if (reduce) addEventListener("scroll", once, { passive: true });
    dark.addEventListener("change", theme);
    new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    size(); theme();
    if (!reduce) (function loop(ms) {
      if (api.active && ms - last > 30) { last = ms; frame(ms - t0); } // ~30 fps is plenty for a backdrop
      requestAnimationFrame(loop);
    })(t0);
  }
  return api;
})();
