// Fig. 3: gradient descent vs momentum on a loss surface.
// Click the map to drop two particles at the same point; both use the same step size,
// one also keeps velocity (Polyak's heavy ball: v <- βv - η∇L, θ <- θ + v).
(() => {
  const cv = document.getElementById("gd");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const $ = id => document.getElementById(id);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TAU = 2 * Math.PI, ETA = .05, BETA = .9, MAX = 900, RATE = 32; // steps per second
  const X0 = -3.2, X1 = 3.2, Y0 = -2, Y1 = 2, START = [-2.8, 1.3];
  const NIGHT = { gd: "#8fb0ff", mo: "#ff8a65" }, DAY = { gd: "#2350c4", mo: "#bf3f27" }, INK = "#142033";
  const day = () => document.documentElement.dataset.theme === "light"; // light theme: a printed contour map

  // loss: a bowl, three wells of different depth, a little ripple
  const WELLS = [[1.6, -0.3, .7, 1.3], [-0.6, 0.35, .38, .4], [-2.0, -0.75, .45, .5]];
  const L = (x, y) => {
    let v = .06 * ((x - 1.6) ** 2 + 2 * y * y) + .06 * Math.sin(1.7 * x) * Math.cos(1.5 * y);
    for (const [a, b, s, A] of WELLS) v -= A * Math.exp(-((x - a) ** 2 + (y - b) ** 2) / (2 * s * s));
    return v;
  };
  const grad = (x, y) => {
    let gx = .12 * (x - 1.6) + .06 * 1.7 * Math.cos(1.7 * x) * Math.cos(1.5 * y);
    let gy = .24 * y - .06 * 1.5 * Math.sin(1.7 * x) * Math.sin(1.5 * y);
    for (const [a, b, s, A] of WELLS) {
      const e = A * Math.exp(-((x - a) ** 2 + (y - b) ** 2) / (2 * s * s)) / (s * s);
      gx += e * (x - a); gy += e * (y - b);
    }
    return [gx, gy];
  };

  let W = 0, H = 0, map = null, mapDay = null, runs = [], step = 0, acc = 0, last = 0, visible = false, started = false;
  const sx = x => (x - X0) / (X1 - X0) * W, sy = y => (Y1 - y) / (Y1 - Y0) * H;
  const wx = px => X0 + px / W * (X1 - X0), wy = py => Y1 - py / H * (Y1 - Y0);

  // ---- the surface, rendered once per size ------------------------------
  const STOPS = [[0, 255, 222, 160, .9], [.1, 255, 150, 90, .7], [.28, 200, 80, 150, .45], [.5, 110, 90, 210, .3], [.75, 50, 65, 160, .16], [1, 20, 25, 70, .04]];
  function colour(t) {
    for (let i = 1; i < STOPS.length; i++) if (t <= STOPS[i][0]) {
      const a = STOPS[i - 1], b = STOPS[i], k = (t - a[0]) / (b[0] - a[0]);
      return [1, 2, 3, 4].map(j => a[j] + (b[j] - a[j]) * k);
    }
    return STOPS[STOPS.length - 1].slice(1);
  }
  function render() {
    const s = 1 / Math.min(devicePixelRatio || 1, 2), w = Math.ceil(W / s), h = Math.ceil(H / s), vals = new Float32Array(w * h);
    let lo = 1e9, hi = -1e9;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const v = L(wx(i * s), wy(j * s)); vals[j * w + i] = v;
      if (v < lo) lo = v; if (v > hi) hi = v;
    }
    const off = document.createElement("canvas"); off.width = w; off.height = h;
    const oc = off.getContext("2d"), img = oc.createImageData(w, h), d = img.data, BANDS = 11;
    const offD = document.createElement("canvas"); offD.width = w; offD.height = h;
    const ocD = offD.getContext("2d"), imgD = ocD.createImageData(w, h), dD = imgD.data;
    const band = v => Math.floor(Math.pow((v - lo) / (hi - lo), .6) * BANDS);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = j * w + i, t = Math.pow((vals[k] - lo) / (hi - lo), .6), b = band(vals[k]);
      let [r, g, bl, a] = colour(t);
      const edge = (i + 1 < w && band(vals[k + 1]) !== b) || (j + 1 < h && band(vals[k + w]) !== b);
      if (edge) { r = 205; g = 215; bl = 255; a = Math.max(a, .2); }
      d[k * 4] = r; d[k * 4 + 1] = g; d[k * 4 + 2] = bl; d[k * 4 + 3] = a * 255;
      // printed version: white hills, pale blue valleys in steps, ink contours, dense lines in the deepest band
      const q = 1 - b / BANDS, ink = edge || (b === 0 && (i + j) % 5 === 0);
      dD[k * 4] = ink ? 20 : 255 - 55 * q; dD[k * 4 + 1] = ink ? 32 : 255 - 41 * q; dD[k * 4 + 2] = ink ? 51 : 255 - 17 * q;
      dD[k * 4 + 3] = ink ? (edge ? 150 : 70) : 255;
    }
    oc.putImageData(img, 0, 0); ocD.putImageData(imgD, 0, 0);
    map = off; mapDay = offD;
  }

  // ---- particles --------------------------------------------------------
  function drop(x, y) {
    runs = [{ k: "gd", beta: 0 }, { k: "mo", beta: BETA }].map(r => ({ ...r, x, y, vx: 0, vy: 0, path: [[x, y]], done: false }));
    step = 0; acc = 0;
    if (reduce) { while (advance()); draw(); }
    readout();
  }
  function advance() {
    let moving = false;
    for (const r of runs) {
      if (r.done) continue;
      const [gx, gy] = grad(r.x, r.y);
      r.vx = r.beta * r.vx - ETA * gx; r.vy = r.beta * r.vy - ETA * gy;
      r.x += r.vx; r.y += r.vy; r.path.push([r.x, r.y]);
      if ((Math.hypot(gx, gy) < 2e-3 && Math.hypot(r.vx, r.vy) < 1e-3) || step >= MAX) r.done = true;
      else moving = true;
    }
    if (moving) step++;
    return moving;
  }
  function readout() {
    const [g, m] = runs;
    if (!g) return;
    $("gdLg").textContent = L(g.x, g.y).toFixed(2);
    $("gdLm").textContent = L(m.x, m.y).toFixed(2);
    $("gdN").textContent = step;
  }

  // ---- drawing ----------------------------------------------------------
  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render();
  }
  function draw() {
    if (!W) return;
    const space = window.SpaceSky && SpaceSky.active, paper = day(), C = paper ? DAY : NIGHT, fg = paper ? INK : "rgba(255,255,255,.8)";
    ctx.clearRect(0, 0, W, H);
    if (paper) { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H); }
    else if (!space) { // light theme: own night panel, like the orrery
      const g = ctx.createRadialGradient(W / 2, H * .4, 0, W / 2, H / 2, W * .7);
      g.addColorStop(0, "#141c3f"); g.addColorStop(1, "#04050c");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    ctx.imageSmoothingEnabled = true; ctx.drawImage(paper ? mapDay : map, 0, 0, W, H);
    // the global minimum
    const gx = sx(1.63), gy = sy(-0.28);
    ctx.strokeStyle = fg; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(gx - 5, gy); ctx.lineTo(gx + 5, gy); ctx.moveTo(gx, gy - 5); ctx.lineTo(gx, gy + 5); ctx.stroke();
    ctx.font = 'italic 400 15px "STIX Two Text",Georgia,serif'; ctx.fillStyle = fg; ctx.textAlign = "left";
    ctx.fillText("θ*", gx + 8, gy - 6);
    for (const r of runs) {
      ctx.strokeStyle = C[r.k]; ctx.lineWidth = 1.6; ctx.globalAlpha = .9;
      ctx.beginPath(); r.path.forEach(([x, y], i) => i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y))); ctx.stroke();
      ctx.globalAlpha = 1;
      const px = sx(r.x), py = sy(r.y);
      if (!paper) {
        const glow = ctx.createRadialGradient(px, py, 0, px, py, 16);
        glow.addColorStop(0, C[r.k] + "aa"); glow.addColorStop(1, C[r.k] + "00");
        ctx.fillStyle = glow; ctx.fillRect(px - 16, py - 16, 32, 32);
      }
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(px, py, 3, 0, TAU); ctx.fill();
      ctx.strokeStyle = C[r.k]; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, 5.5, 0, TAU); ctx.stroke();
      if (r.done) { ctx.globalAlpha = .6; ctx.beginPath(); ctx.arc(px, py, 10, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
    }
    if (runs[0]) { // start point
      const [x, y] = runs[0].path[0];
      ctx.strokeStyle = fg; ctx.lineWidth = 1; ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.arc(sx(x), sy(y), 7, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.lineWidth = 1;
  }

  // ---- input ------------------------------------------------------------
  cv.addEventListener("click", e => { const b = cv.getBoundingClientRect(); drop(wx(e.clientX - b.left), wy(e.clientY - b.top)); });
  $("gdReplay").addEventListener("click", () => drop(...START));
  $("gdRandom").addEventListener("click", () => drop(X0 + .3 + Math.random() * (X1 - X0 - .6), Y0 + .3 + Math.random() * (Y1 - Y0 - .6)));
  addEventListener("resize", () => { size(); draw(); });
  new MutationObserver(() => draw()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => { // start the demo when the figure scrolls into view
      visible = es[0].isIntersecting;
      if (visible && !started) { started = true; drop(...START); }
    }, { threshold: .4 });
    io.observe(cv);
  } else { visible = true; started = true; }

  size(); drop(...START); draw();
  if (!reduce) (function loop(now) {
    const dt = Math.min(.1, (now - (last || now)) / 1000); last = now;
    if (visible) {
      acc += dt * RATE;
      let moved = false;
      while (acc >= 1) { acc--; if (advance()) moved = true; }
      if (moved) readout();
      draw();
    }
    requestAnimationFrame(loop);
  })(performance.now());
})();
