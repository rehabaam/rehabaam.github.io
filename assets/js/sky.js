// The real night sky. SpaceSky.draw() paints the ~2,300 stars brighter than magnitude 5.3, the
// constellation figures and a Milky Way band along the true galactic plane, through any camera
// rotation. The #sky canvas (if present) uses it as a fixed backdrop for the whole page in the
// dark "space" theme, pointed at the part of the sky that is overhead for the visitor right now.
// Star and constellation data: d3-celestial by Olaf Frohn (BSD-3-Clause), in assets/data/sky.json;
// stars from XHIP (Anderson & Francis 2012, VizieR V/137D), constellation lines from the IAU figures.
window.SpaceSky = (() => {
  const TAU = 2 * Math.PI, D = Math.PI / 180;
  const vec = (ra, dec) => [Math.cos(dec * D) * Math.cos(ra * D), Math.cos(dec * D) * Math.sin(ra * D), Math.sin(dec * D)];
  const norm = v => { const l = Math.hypot(...v); return v.map(c => c / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const rnd = (s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)(20261129);

  // Milky Way: north galactic pole and galactic centre (J2000)
  const N = vec(192.859, 27.128), U = norm(vec(266.405, -28.936)), V = cross(N, U);
  const band = (spread, centre) => {
    const t = centre ? (rnd() + rnd() + rnd() - 1.5) * 1.6 : rnd() * TAU, g = (rnd() + rnd() + rnd() - 1.5) * spread;
    return norm([0, 1, 2].map(j => U[j] * Math.cos(t) + V[j] * Math.sin(t) + N[j] * g));
  };
  const dust = [], nebulae = [];
  for (let i = 0; i < 7000; i++) dust.push({ v: band(.13, i % 3 === 0), r: .6 + rnd() * .6, a: .05 + rnd() * .16 });
  const NEB = ["rgba(110,130,255,", "rgba(170,110,255,", "rgba(255,120,170,", "rgba(80,190,230,", "rgba(255,190,140,"];
  for (let i = 0; i < 16; i++) nebulae.push({ v: band(.06, i < 7), r: .12 + rnd() * .22, a: .05 + rnd() * .08, c: NEB[(rnd() * NEB.length) | 0] });

  // faint, unresolved background stars (fainter than the catalogue) so the sky is not empty between constellations
  const onSphere = () => { const z = rnd() * 2 - 1, t = rnd() * TAU, r = Math.sqrt(1 - z * z); return [r * Math.cos(t), r * Math.sin(t), z]; };
  const faint = [];
  for (let i = 0; i < 2600; i++) faint.push({ v: onSphere(), r: .45 + rnd() * .35, a: .12 + rnd() * .28, c: rnd() < .7 ? "#dfe8ff" : "#fff1d6", ph: rnd() * TAU, sp: 1 });
  let stars = faint.slice(), figures = [], labels = [];
  const colour = bv => bv < 0 ? "#aecbff" : bv < .3 ? "#dfe8ff" : bv < .6 ? "#ffffff" : bv < 1 ? "#fff1d6" : bv < 1.4 ? "#ffd9ae" : "#ffc48a";
  function setData(d) {
    stars = faint.concat(d.stars.map(([ra, dec, mag, bv]) => ({ v: vec(ra, dec), r: Math.max(.5, 2.5 - .4 * mag), a: Math.min(1, Math.max(.28, 1.05 - .14 * mag)),
      c: colour(bv), ph: rnd() * TAU, sp: .6 + rnd() * 2.4 })));
    figures = Object.entries(d.lines).map(([id, segs]) => ({ id, segs: segs.map(s => s.map(([ra, dec]) => vec(ra, dec))) }));
    labels = d.names.map(([id, name, ra, dec, rank]) => ({ id, name, v: vec(ra, dec), rank }));
    api.ready = true;
    if (api.onready) api.onready();
  }

  // rot(x, y, z) -> [screen x, screen y, depth towards viewer]; the far hemisphere is drawn (gnomonic projection).
  // opts.figures draws constellation lines; opts.focus = [x, y] lights up the nearest constellation and names it.
  function draw(ctx, w, h, rot, sec, still, opts = {}) {
    const S = Math.max(w, h) * .62, ox = w / 2, oy = h / 2;
    const proj = v => {
      const [a, b, d] = rot(v[0], v[1], v[2]);
      if (d > -.2) return null;
      const s = -1 / d;
      return [ox + a * s * S, oy + b * s * S, s];
    };
    const inside = (q, m) => q && q[0] > -m && q[0] < w + m && q[1] > -m && q[1] < h + m;
    ctx.globalCompositeOperation = "lighter";
    for (const n of nebulae) {
      const q = proj(n.v);
      if (!q) continue;
      const r = n.r * S * Math.min(q[2], 1.6);
      if (!inside(q, r)) continue;
      const g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], r);
      g.addColorStop(0, n.c + n.a + ")"); g.addColorStop(1, n.c + "0)");
      ctx.fillStyle = g; ctx.fillRect(q[0] - r, q[1] - r, 2 * r, 2 * r);
    }
    ctx.fillStyle = "#b9c6ff";
    for (const s of dust) {
      const q = proj(s.v);
      if (!inside(q, 0)) continue;
      ctx.globalAlpha = s.a; ctx.fillRect(q[0], q[1], s.r, s.r);
    }
    ctx.globalCompositeOperation = "source-over";

    if (opts.figures && figures.length) {
      let focus = null;
      if (opts.focus) {
        let best = 150 * 150;
        for (const l of labels) {
          const q = proj(l.v);
          if (!q) continue;
          const d2 = (q[0] - opts.focus[0]) ** 2 + (q[1] - opts.focus[1]) ** 2;
          if (d2 < best) { best = d2; focus = l.id; }
        }
      }
      ctx.lineWidth = 1;
      for (const f of figures) {
        const on = f.id === focus;
        ctx.strokeStyle = on ? "rgba(150,180,255,.55)" : "rgba(150,175,255,.11)";
        ctx.beginPath();
        for (const seg of f.segs) {
          let prev = null;
          for (const v of seg) {
            const q = proj(v);
            if (q && prev && Math.abs(q[0] - prev[0]) < w && Math.abs(q[1] - prev[1]) < h) { ctx.moveTo(prev[0], prev[1]); ctx.lineTo(q[0], q[1]); }
            prev = q;
          }
        }
        ctx.stroke();
      }
      ctx.textAlign = "center";
      for (const l of labels) {
        const on = l.id === focus;
        if (!on && l.rank > 1) continue;
        const q = proj(l.v);
        if (!inside(q, -10)) continue;
        ctx.font = on ? 'italic 400 15px "STIX Two Text",Georgia,serif' : 'italic 400 12px "STIX Two Text",Georgia,serif';
        ctx.fillStyle = on ? "rgba(225,232,255,.9)" : "rgba(190,205,255,.22)";
        ctx.fillText(l.name, q[0], q[1]);
      }
    }

    ctx.globalCompositeOperation = "lighter";
    for (const s of stars) {
      const q = proj(s.v);
      if (!inside(q, 4)) continue;
      const a = s.a * (still || s.r < 1 ? 1 : .75 + .25 * Math.sin(sec * s.sp + s.ph));
      ctx.fillStyle = s.c;
      if (s.r < 1.1) { ctx.globalAlpha = a; ctx.fillRect(q[0] - s.r / 2, q[1] - s.r / 2, s.r, s.r); continue; }
      ctx.globalAlpha = a * .13; ctx.beginPath(); ctx.arc(q[0], q[1], s.r * 2.8, 0, TAU); ctx.fill();
      ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(q[0], q[1], s.r * .7, 0, TAU); ctx.fill();
      if (s.r > 2.4) {
        ctx.globalAlpha = a * .3; ctx.fillRect(q[0] - s.r * 4, q[1] - .4, s.r * 8, .8); ctx.fillRect(q[0] - .4, q[1] - s.r * 4, .8, s.r * 8);
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  }

  const api = { draw, setData, ready: false, active: false, onready: null };
  // the star catalogue (28 kB) is only fetched once the dark theme needs it
  let asked = false;
  const need = () => {
    if (asked) return; asked = true;
    if (window.__SKY) setData(window.__SKY);
    else fetch("assets/data/sky.json").then(r => r.json()).then(setData).catch(() => {});
  };

  // ---- whole-page backdrop -------------------------------------------
  const cv = document.getElementById("sky");
  if (cv) {
    const ctx = cv.getContext("2d", { willReadFrequently: true }); // the hero reads it back for lensing
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dark = matchMedia("(prefers-color-scheme: dark)");
    let W = 0, H = 0, bg = null, last = -1e9, queued = false, pointer = null;
    const t0 = performance.now();
    // Where the visitor probably is: longitude from the time zone, a mid-northern latitude.
    const LON = -new Date().getTimezoneOffset() / 60 * 15, LAT = 50;
    const lst = ms => { // local sidereal time in degrees
      const jd = ms / 864e5 + 2440587.5;
      return ((280.46061837 + 360.98564736629 * (jd - 2451545) + LON) % 360 + 360) % 360;
    };
    const isSpace = () => { const t = document.documentElement.dataset.theme; return t ? t === "dark" : dark.matches; };
    function size() {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      W = innerWidth; H = innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bg = ctx.createRadialGradient(W / 2, -H * .1, 0, W / 2, H * .3, Math.max(W, H) * 1.1);
      bg.addColorStop(0, "#131b40"); bg.addColorStop(.45, "#070a18"); bg.addColorStop(1, "#020308");
    }
    function frame(ms) {
      const max = Math.max(1, document.documentElement.scrollHeight - H), sc = Math.min(1, scrollY / max);
      // look at the meridian, starting near the zenith and tilting south as the page scrolls (parallax)
      const f = vec(lst(Date.now()), LAT - 8 - sc * 45);
      const r = norm(cross(f, [0, 0, 1])), u = cross(r, f);
      const rot = (x, y, z) => { const v = [x, y, z]; return [dot(v, r), -dot(v, u), -dot(v, f)]; };
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      draw(ctx, W, H, rot, ms / 1000, reduce, { figures: true, focus: pointer });
    }
    const once = () => { if (queued || !api.active) return; queued = true; requestAnimationFrame(ms => { queued = false; frame(ms - t0); }); };
    api.redraw = once;
    function theme() { api.active = isSpace(); cv.hidden = !api.active; if (api.active) need(); once(); }
    api.onready = once;
    addEventListener("resize", () => { size(); once(); });
    addEventListener("pointermove", e => { if (e.pointerType === "mouse") { pointer = [e.clientX, e.clientY]; if (reduce) once(); } }, { passive: true });
    addEventListener("pointerleave", () => { pointer = null; });
    if (reduce) addEventListener("scroll", once, { passive: true });
    dark.addEventListener("change", theme);
    new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    size(); theme();
    if (!reduce) (function loop(ms) {
      if (api.active && ms - last > 30) { last = ms; frame(ms - t0); } // ~30 fps is plenty for a backdrop
      requestAnimationFrame(loop);
    })(t0);
  }
  if (!cv) need();
  return api;
})();
