// Orrery of public GitHub repositories, drawn against a starfield in 2D or 3D.
// Data: browser cache (1 h) -> GitHub API -> assets/data/repos.json snapshot.
// Distance from the centre grows with time since the last push (log scale),
// speed follows Kepler's third law (T^2 ∝ a^3), size is repo size, colour is language, moons are stars.
(() => {
  const USER = "rehabaam";
  const EXCLUDE = new Set(["rehabaam"]); // profile README repo
  const CACHE_KEY = "repos-v1", CACHE_MS = 36e5, DAY = 864e5, VIEW_KEY = "orrery-view";
  const LANG = { Go: "#00ADD8", Rust: "#dea584", Python: "#3572A5", "Jupyter Notebook": "#DA5B0B", Java: "#b07219",
    "Objective-C": "#438eff", Shell: "#89e051", CSS: "#663399", HTML: "#e34c26", JavaScript: "#f1e05a", Swift: "#F05138" };
  const ACCENT = "#ff8a65", TAU = 2 * Math.PI;

  const $ = id => document.getElementById(id);
  const cv = $("orrery");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const stage = cv.parentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let bodies = [], sel = 0, hover = -1, W = 0, R = 0, maxL = 1, bg = null, visible = true;
  let mode = 1;
  try { if (localStorage.getItem(VIEW_KEY) === "2d") mode = 0; } catch (e) {}
  const cam = { yaw: -0.6, tilt: 1.0, m: mode };
  let drag = null, lastTouch = 0;
  const t0 = performance.now();

  // ---- formatting -------------------------------------------------------
  const ago = d => {
    const days = (Date.now() - new Date(d)) / DAY;
    if (days < 1) return "today";
    if (days < 2) return "yesterday";
    if (days < 45) return Math.round(days) + " days ago";
    if (days < 550) return Math.round(days / 30.4) + " months ago";
    return (days / 365.25).toFixed(1).replace(/\.0$/, "") + " years ago";
  };
  const kb = n => n >= 1024 ? (n / 1024).toFixed(n >= 10240 ? 0 : 1) + " MB" : n + " KB";
  const radius = days => .17 + .78 * Math.log(1 + days) / maxL;
  const period = b => Math.pow(b.a / .95, 1.5) * 60; // seconds per turn on screen
  const mix = (hex, t, to) => {
    const n = parseInt(hex.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v + (to - v) * t));
    return `rgb(${c})`;
  };

  // ---- sky: seeded so the constellations stay put between visits --------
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
  const stars = [];
  for (let i = 0; i < 3000; i++) {
    const big = rnd() < .012;
    stars.push({ v: onSphere(), r: big ? 1.3 + rnd() * 1.3 : .45 + Math.pow(rnd(), 2) * .7, a: big ? .8 + rnd() * .2 : .2 + rnd() * .6,
      c: TINT[(rnd() * TINT.length) | 0],
      ph: rnd() * TAU, sp: .6 + rnd() * 2.4 });
  }
  const dust = [];
  for (let i = 0; i < 6000; i++) dust.push({ v: inBand(.14), r: .6 + rnd() * .6, a: .06 + rnd() * .18 });
  const NEB = ["rgba(110,130,255,", "rgba(170,110,255,", "rgba(255,120,170,", "rgba(80,190,230,", "rgba(140,160,255,"];
  const nebulae = [];
  for (let i = 0; i < 14; i++) nebulae.push({ v: i < 11 ? inBand(.07) : onSphere(), r: .14 + rnd() * .24, a: .05 + rnd() * .09,
    c: NEB[(rnd() * NEB.length) | 0] });

  // ---- camera -----------------------------------------------------------
  let cY = 1, sY = 0, cP = 1, sP = 0, cx = 0, cy = 0, Z = 0, persp = 0;
  const rot = (x, y, z) => {
    const x1 = x * cY - y * sY, y1 = x * sY + y * cY;
    return [x1, y1 * cP - z * sP, y1 * sP + z * cP]; // screen x, screen y, depth (towards viewer)
  };
  const proj = (x, y, z) => {
    const [a, b, d] = rot(x, y, z), f = 1 / (1 - d * persp);
    return [cx + a * f * Z, cy + b * f * Z, f, d];
  };
  const skyProj = v => { // gnomonic projection of the far hemisphere
    const [a, b, d] = rot(v[0], v[1], v[2]);
    if (d > -.2) return null;
    const s = -1 / d, S = W * .62;
    return [W / 2 + a * s * S, W / 2 + b * s * S, s];
  };

  // ---- data -------------------------------------------------------------
  function build(repos) {
    const list = repos.filter(r => !r.fork && !EXCLUDE.has(r.name))
      .sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at));
    const days = list.map(r => Math.max(1, (Date.now() - new Date(r.pushed_at)) / DAY));
    maxL = Math.log(1 + Math.max(...days, 400));
    bodies = list.map((r, i) => {
      const color = LANG[r.language] || "#8b8fa8";
      return { r, days: days[i], a: radius(days[i]), phase: (i * 2.39996) % TAU,
        inc: ((i * 0.618) % 1 - .5) * .28, node: (i * 1.7) % TAU, // small inclinations for the 3D view
        size: 3 + 2.1 * Math.log10(r.size + 1), color, light: mix(color, .55, 255), dark: mix(color, .65, 0),
        x: 0, y: 0, f: 1, d: 0, sr: 0 };
    });
    select(0);
  }

  const step = d => bodies.length && select((sel + d + bodies.length) % bodies.length);

  function select(i) {
    const b = bodies[i];
    if (!b) return;
    sel = i;
    const r = b.r;
    $("dName").textContent = r.name;
    $("dDesc").textContent = r.description || "No description yet.";
    $("dSw").style.background = b.color;
    $("dLang").textContent = r.language || "–";
    $("dPush").textContent = ago(r.pushed_at);
    $("dPer").textContent = period(b).toFixed(1) + " s";
    $("dSize").textContent = kb(r.size);
    $("dStars").textContent = r.stargazers_count;
    $("dLink").href = r.html_url;
    $("dIdx").textContent = (i + 1) + " / " + bodies.length;
    redraw();
  }

  // ---- drawing ----------------------------------------------------------
  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; R = W / 2;
    cv.width = W * dpr; cv.height = W * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bg = ctx.createRadialGradient(W / 2, W * .42, 0, W / 2, W / 2, W * .78);
    bg.addColorStop(0, "#141c3f"); bg.addColorStop(.5, "#080b1c"); bg.addColorStop(1, "#020308");
  }

  function sky(sec) {
    ctx.globalCompositeOperation = "lighter";
    for (const n of nebulae) {
      const q = skyProj(n.v);
      if (!q) continue;
      const r = n.r * W * .62 * Math.min(q[2], 1.6);
      if (q[0] < -r || q[0] > W + r || q[1] < -r || q[1] > W + r) continue;
      const g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], r);
      g.addColorStop(0, n.c + n.a + ")"); g.addColorStop(1, n.c + "0)");
      ctx.fillStyle = g; ctx.fillRect(q[0] - r, q[1] - r, 2 * r, 2 * r);
    }
    ctx.fillStyle = "#b9c6ff";
    for (const s of dust) {
      const q = skyProj(s.v);
      if (!q || q[0] < 0 || q[0] > W || q[1] < 0 || q[1] > W) continue;
      ctx.globalAlpha = s.a; ctx.fillRect(q[0], q[1], s.r, s.r);
    }
    for (const s of stars) {
      const q = skyProj(s.v);
      if (!q || q[0] < -4 || q[0] > W + 4 || q[1] < -4 || q[1] > W + 4) continue;
      const a = s.a * (reduce || s.r < .9 ? 1 : .72 + .28 * Math.sin(sec * s.sp + s.ph));
      ctx.fillStyle = s.c;
      if (s.r < 1.2) { ctx.globalAlpha = a; ctx.fillRect(q[0], q[1], s.r, s.r); continue; }
      ctx.globalAlpha = a * .12; ctx.beginPath(); ctx.arc(q[0], q[1], s.r * 2.6, 0, TAU); ctx.fill();
      ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(q[0], q[1], s.r * .75, 0, TAU); ctx.fill();
      if (s.r > 2.3) { // diffraction spikes on the brightest few
        ctx.globalAlpha = a * .35; ctx.fillRect(q[0] - s.r * 4, q[1] - .4, s.r * 8, .8); ctx.fillRect(q[0] - .4, q[1] - s.r * 4, .8, s.r * 8);
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  }

  function path(a, inc, node, m) {
    ctx.beginPath();
    for (let t = 0; t <= 120; t++) {
      const th = t / 120 * TAU, [x, y] = proj(Math.cos(th) * a, Math.sin(th) * a, Math.sin(th - node) * inc * a * m);
      t ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
  }

  function sun(k) {
    const [x, y, f] = proj(0, 0, 0), r = 38 * k * f;
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(255,246,220,.95)"); g.addColorStop(.16, "rgba(255,214,140,.5)");
    g.addColorStop(.45, "rgba(255,160,90,.12)"); g.addColorStop(1, "rgba(255,140,80,0)");
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#fffaf0"; ctx.beginPath(); ctx.arc(x, y, 5.5 * k * f, 0, TAU); ctx.fill();
    return [x, y];
  }

  function planet(b, sx, sy, sec) {
    const s = b.sr, dx = sx - b.x, dy = sy - b.y, l = Math.hypot(dx, dy) || 1;
    const g = ctx.createRadialGradient(b.x + dx / l * s * .45, b.y + dy / l * s * .45, s * .05, b.x, b.y, s);
    g.addColorStop(0, b.light); g.addColorStop(.5, b.color); g.addColorStop(1, b.dark);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, s, 0, TAU); ctx.fill();
    ctx.fillStyle = "#e6ebff";
    for (let m = 0; m < b.r.stargazers_count; m++) {
      const ma = sec * 2 + m * Math.PI, mr = s + 6 * b.f;
      ctx.beginPath(); ctx.arc(b.x + Math.cos(ma) * mr, b.y + Math.sin(ma) * mr * (1 - .55 * cam.m * sP), 1.6 * b.f, 0, TAU); ctx.fill();
    }
  }

  function draw(ms) {
    if (!W) return;
    const sec = ms / 1000, k = W / 520, m = cam.m, p = cam.tilt * m;
    cY = Math.cos(cam.yaw); sY = Math.sin(cam.yaw); cP = Math.cos(p); sP = Math.sin(p);
    cx = W / 2; cy = W / 2 - .13 * m * R; Z = R * (1 - .08 * m); persp = m / 3.2;

    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, W);
    sky(sec);

    ctx.font = '400 10px "IBM Plex Mono",monospace'; ctx.textAlign = "left";
    for (const [d, label] of [[7, "1 week"], [30, "1 month"], [365, "1 year"], [1826, "5 years"]]) {
      const a = radius(d);
      if (a > .97) continue;
      ctx.strokeStyle = "rgba(190,205,255,.2)"; ctx.setLineDash([2, 5]);
      path(a, 0, 0, 0); ctx.stroke(); ctx.setLineDash([]);
      const th = (m > .5 ? 1 : -1) * Math.PI / 2 - cam.yaw, [lx, ly] = proj(Math.cos(th) * a, Math.sin(th) * a, 0);
      ctx.fillStyle = "rgba(200,210,255,.5)"; ctx.fillText(label, lx + 4, ly - 4);
    }

    bodies.forEach(b => {
      const ang = b.phase + (reduce ? 0 : TAU * sec / period(b));
      const P = proj(Math.cos(ang) * b.a, Math.sin(ang) * b.a, Math.sin(ang - b.node) * b.inc * b.a * m);
      b.x = P[0]; b.y = P[1]; b.f = P[2]; b.d = P[3]; b.sr = b.size * k * b.f;
    });
    const marked = [...new Set([hover, sel])].filter(i => bodies[i]);
    for (const i of marked) {
      const b = bodies[i];
      ctx.strokeStyle = ACCENT; ctx.globalAlpha = i === sel ? .7 : .35;
      path(b.a, b.inc, b.node, m); ctx.stroke(); ctx.globalAlpha = 1;
    }

    const order = bodies.map((_, i) => i).sort((i, j) => bodies[i].d - bodies[j].d);
    let sp = null;
    const sunPos = () => sp || (sp = sun(k));
    const [sx, sy] = proj(0, 0, 0);
    for (const i of order) { if (bodies[i].d > 0) sunPos(); planet(bodies[i], sx, sy, sec); }
    sunPos();

    for (const i of marked) {
      const b = bodies[i], s = b.sr, right = b.x > cx;
      ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(b.x, b.y, s + 4, 0, TAU); ctx.stroke(); ctx.lineWidth = 1;
      ctx.font = '500 12px "IBM Plex Sans",sans-serif'; ctx.fillStyle = "#f4f6ff"; ctx.textAlign = right ? "right" : "left";
      ctx.shadowColor = "rgba(0,0,0,.9)"; ctx.shadowBlur = 4;
      ctx.fillText(b.r.name, b.x + (right ? -(s + 8) : s + 8), b.y - s - 6);
      ctx.shadowBlur = 0;
    }
  }

  const redraw = () => { if (reduce) draw(0); };

  // ---- view switching ---------------------------------------------------
  function setMode(n) {
    mode = n;
    $("v2d").setAttribute("aria-pressed", String(n === 0));
    $("v3d").setAttribute("aria-pressed", String(n === 1));
    stage.dataset.view = n ? "3d" : "2d";
    cv.style.touchAction = n ? "pan-y" : "manipulation";
    cursor();
    try { localStorage.setItem(VIEW_KEY, n ? "3d" : "2d"); } catch (e) {}
    if (reduce) { cam.m = n; draw(0); }
  }
  const cursor = () => { cv.style.cursor = drag && drag.moved ? "grabbing" : hover >= 0 ? "pointer" : mode ? "grab" : "default"; };

  // ---- input ------------------------------------------------------------
  function hit(e) {
    const rc = cv.getBoundingClientRect(), x = e.clientX - rc.left, y = e.clientY - rc.top;
    let best = -1, bd = 1e9;
    bodies.forEach((b, i) => {
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < Math.max(14, b.sr + 8) && d < bd) { bd = d; best = i; }
    });
    return best;
  }

  cv.addEventListener("pointerdown", e => {
    drag = { x: e.clientX, y: e.clientY, yaw: cam.yaw, tilt: cam.tilt, moved: false, id: e.pointerId };
  });
  cv.addEventListener("pointermove", e => {
    if (drag && mode) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 4) { drag.moved = true; cv.setPointerCapture(drag.id); }
      if (drag.moved) {
        cam.yaw = drag.yaw + dx * .008;
        cam.tilt = Math.min(1.2, Math.max(.2, drag.tilt - dy * .006));
        lastTouch = performance.now(); cursor(); redraw(); return;
      }
    }
    hover = hit(e); cursor(); redraw();
  });
  cv.addEventListener("pointerup", e => {
    if (drag && !drag.moved) { const i = hit(e); if (i >= 0) select(i); }
    drag = null; cursor();
  });
  cv.addEventListener("pointercancel", () => { drag = null; cursor(); });
  cv.addEventListener("pointerleave", () => { if (!drag) { hover = -1; cursor(); redraw(); } });
  cv.addEventListener("keydown", e => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); step(1); }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); step(-1); }
  });
  $("prev").addEventListener("click", () => step(-1));
  $("next").addEventListener("click", () => step(1));
  $("v2d").addEventListener("click", () => setMode(0));
  $("v3d").addEventListener("click", () => setMode(1));
  addEventListener("resize", () => { size(); redraw(); });
  if ("IntersectionObserver" in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(cv);

  // ---- loading ----------------------------------------------------------
  function status(text) { $("orbStatus").textContent = text; }
  const time = ms => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  async function load() {
    try {
      const c = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (c && Date.now() - c.at < CACHE_MS) { build(c.data); status("Live from GitHub · fetched " + time(c.at)); return; }
    } catch (e) {}
    try {
      const res = await fetch(`https://api.github.com/users/${USER}/repos?per_page=100&type=owner`, { headers: { Accept: "application/vnd.github+json" } });
      if (!res.ok) throw new Error(res.status);
      const data = (await res.json()).map(({ name, description, language, stargazers_count, pushed_at, html_url, size, fork }) =>
        ({ name, description, language, stargazers_count, pushed_at, html_url, size, fork }));
      build(data);
      status("Live from GitHub · fetched " + time(Date.now()));
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data })); } catch (e) {}
    } catch (e) {
      try {
        const snap = await (await fetch("assets/data/repos.json")).json();
        build(snap);
        status("GitHub unavailable · showing saved snapshot");
      } catch (e2) { status("Couldn't load repositories. See github.com/" + USER); }
    }
  }

  size(); setMode(mode);
  load().then(redraw);
  if (!reduce) {
    let last = t0;
    (function loop(now) {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      cam.m += (mode - cam.m) * Math.min(1, dt * 5);
      if (Math.abs(mode - cam.m) < .001) cam.m = mode;
      if (mode && !drag && now - lastTouch > 3000) cam.yaw += dt * .035;
      if (visible) draw(now - t0);
      requestAnimationFrame(loop);
    })(t0);
  }
})();
