// Fig. 3: the Collatz conjecture (3x + 1), the subject of two of my repos (Go: 3xplus1, Rust: collatz-conjecture).
// Three views of the same rule, n -> n/2 if even, 3n + 1 if odd:
//   tree:  every path from n to 1, drawn backwards from 1, turning one way on even steps and the other on odd
//   paths: the "hailstone" orbit of one number, on a log scale
//   steps: how many steps every number up to 10,000 needs
(() => {
  const cv = document.getElementById("collatz");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const $ = id => document.getElementById(id);
  const TAU = 2 * Math.PI, N_TREE = 3000, N_STEPS = 10000;
  const day = () => document.documentElement.dataset.theme === "light";
  let view = "tree", n = 27, W = 0, H = 0, treeImg = null, treeKey = "", stepsImg = null, stepsKey = "";

  const orbit = m => { const o = [m]; while (m !== 1) { m = m % 2 ? 3 * m + 1 : m / 2; o.push(m); } return o; };
  const STEPS = new Uint16Array(N_STEPS + 1);
  for (let i = 2; i <= N_STEPS; i++) { let m = i, s = 0; while (m >= i) { m = m % 2 ? 3 * m + 1 : m / 2; s++; } STEPS[i] = s + STEPS[m]; }
  const maxSteps = Math.max(...STEPS);

  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    treeImg = stepsImg = null;
  }
  const ink = () => day() ? { bg: "#fff", fg: "#142033", mut: "#58657e", rule: "#c6cfdc", hi: "#bf3f27", line: "20,32,51" }
                          : { bg: null, fg: "#e8ecf8", mut: "#97a2bd", rule: "rgba(160,180,255,.18)", hi: "#ff8a65", line: "143,176,255" };

  // the tree, in world units: start at 1 at the origin heading up; each step back is one unit long
  const EVEN = .145, ODD = -.29;
  function treePath(m, cb) {
    const o = orbit(m).reverse();
    let x = 0, y = 0, a = -Math.PI / 2;
    cb(x, y, 0);
    for (let i = 1; i < o.length; i++) { a += o[i] % 2 ? ODD : EVEN; x += Math.cos(a); y += Math.sin(a); cb(x, y, i); }
  }
  let bounds = null;
  function treeBounds() {
    if (bounds) return bounds;
    let x0 = 0, x1 = 0, y0 = 0, y1 = 0;
    for (let m = 2; m <= N_TREE; m++) treePath(m, (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; });
    return bounds = { x0, x1, y0, y1 };
  }
  function treeXf() {
    const b = treeBounds(), pad = 18, s = Math.min((W - 2 * pad) / (b.x1 - b.x0), (H - 2 * pad) / (b.y1 - b.y0));
    return { s, ox: pad + (W - 2 * pad - (b.x1 - b.x0) * s) / 2 - b.x0 * s, oy: pad + (H - 2 * pad - (b.y1 - b.y0) * s) / 2 - b.y0 * s };
  }
  function drawTree(c) {
    const key = W + "x" + H + day();
    if (treeKey !== key || !treeImg) {
      treeKey = key; treeImg = document.createElement("canvas");
      const dpr = Math.min(devicePixelRatio || 1, 2); treeImg.width = W * dpr; treeImg.height = H * dpr;
      const t = treeImg.getContext("2d"); t.setTransform(dpr, 0, 0, dpr, 0, 0);
      const { s, ox, oy } = treeXf();
      t.lineWidth = .6; t.lineCap = "round";
      for (let m = N_TREE; m >= 2; m--) {
        t.beginPath(); treePath(m, (x, y, i) => i ? t.lineTo(ox + x * s, oy + y * s) : t.moveTo(ox + x * s, oy + y * s));
        t.strokeStyle = `rgba(${c.line},${day() ? .16 : .2})`; t.stroke();
      }
    }
    ctx.drawImage(treeImg, 0, 0, W, H);
    if (n <= 1e7) { // the selected number's branch
      const { s, ox, oy } = treeXf();
      ctx.strokeStyle = c.hi; ctx.lineWidth = 2; ctx.beginPath();
      let ex = 0, ey = 0;
      treePath(n, (x, y, i) => { ex = ox + x * s; ey = oy + y * s; i ? ctx.lineTo(ex, ey) : ctx.moveTo(ex, ey); });
      ctx.stroke(); ctx.lineWidth = 1;
      ctx.fillStyle = c.hi; ctx.beginPath(); ctx.arc(ex, ey, 3.5, 0, TAU); ctx.fill();
      ctx.font = '500 12px "IBM Plex Mono",monospace'; ctx.fillStyle = c.fg; ctx.textAlign = ex > W / 2 ? "right" : "left";
      ctx.fillText("n = " + n.toLocaleString("en"), ex + (ex > W / 2 ? -8 : 8), ey - 6);
      const r = treeXf(); ctx.fillStyle = c.mut; ctx.textAlign = "center"; ctx.fillText("1", r.ox, r.oy + 14);
    }
  }

  function axes(c, L, R, T, B, xl, yl) {
    ctx.strokeStyle = c.rule; ctx.beginPath(); ctx.moveTo(L, T); ctx.lineTo(L, H - B); ctx.lineTo(W - R, H - B); ctx.stroke();
    ctx.font = '400 11px "IBM Plex Mono",monospace'; ctx.fillStyle = c.mut;
    ctx.textAlign = "right"; ctx.fillText(xl, W - R, H - B + 26);
    ctx.save(); ctx.translate(14, T); ctx.rotate(-Math.PI / 2); ctx.textAlign = "right"; ctx.fillText(yl, 0, 0); ctx.restore();
  }
  function drawPaths(c) {
    const o = orbit(n), L = 52, R = 18, T = 50, B = 34, top = Math.max(...o), lt = Math.log10(Math.max(top, 10));
    const px = i => L + i / Math.max(1, o.length - 1) * (W - L - R), py = v => T + (1 - Math.log10(v) / lt) * (H - T - B);
    ctx.font = '400 11px "IBM Plex Mono",monospace'; ctx.fillStyle = c.mut; ctx.textAlign = "right"; ctx.strokeStyle = c.rule;
    for (let e = 0; e <= lt; e++) { const y = py(10 ** e); ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(W - R, y); ctx.stroke(); ctx.fillText(e < 4 ? String(10 ** e) : "10" + String(e).split("").map(d => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]).join(""), L - 6, y + 4); }
    axes(c, L, R, T, B, "step →", "value (log)");
    ctx.textAlign = "center";
    const tick = Math.max(1, Math.ceil(o.length / 8 / 10) * 10);
    for (let i = 0; i < o.length; i += tick) ctx.fillText(i, px(i), H - B + 14);
    ctx.strokeStyle = c.hi; ctx.lineWidth = 1.6; ctx.beginPath();
    o.forEach((v, i) => i ? ctx.lineTo(px(i), py(v)) : ctx.moveTo(px(i), py(v))); ctx.stroke(); ctx.lineWidth = 1;
    const ip = o.indexOf(top); ctx.fillStyle = c.hi; ctx.beginPath(); ctx.arc(px(ip), py(top), 3.5, 0, TAU); ctx.fill();
    ctx.fillStyle = c.fg; ctx.textAlign = px(ip) > W / 2 ? "right" : "left";
    ctx.fillText("peak " + top.toLocaleString("en"), px(ip) + (px(ip) > W / 2 ? -8 : 8), py(top) + 4);
  }
  function drawSteps(c) {
    const L = 44, R = 30, T = 50, B = 34, px = m => L + m / N_STEPS * (W - L - R), py = s => T + (1 - s / maxSteps) * (H - T - B);
    const key = W + "x" + H + day();
    if (stepsKey !== key || !stepsImg) {
      stepsKey = key; stepsImg = document.createElement("canvas");
      const dpr = Math.min(devicePixelRatio || 1, 2); stepsImg.width = W * dpr; stepsImg.height = H * dpr;
      const t = stepsImg.getContext("2d"); t.setTransform(dpr, 0, 0, dpr, 0, 0); t.fillStyle = `rgba(${c.line},.55)`;
      for (let m = 1; m <= N_STEPS; m++) t.fillRect(px(m) - .6, py(STEPS[m]) - .6, 1.2, 1.2);
    }
    ctx.font = '400 11px "IBM Plex Mono",monospace'; ctx.fillStyle = c.mut; ctx.strokeStyle = c.rule;
    ctx.textAlign = "right"; for (let s = 0; s <= maxSteps; s += 50) { ctx.beginPath(); ctx.moveTo(L, py(s)); ctx.lineTo(W - R, py(s)); ctx.stroke(); ctx.fillText(s, L - 6, py(s) + 4); }
    ctx.textAlign = "center"; for (let m = 0; m <= N_STEPS; m += 2000) ctx.fillText(m.toLocaleString("en"), px(m), H - B + 14);
    axes(c, L, R, T, B, "n →", "steps to reach 1");
    ctx.drawImage(stepsImg, 0, 0, W, H);
    if (n <= N_STEPS) { ctx.strokeStyle = c.hi; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px(n), py(STEPS[n]), 5, 0, TAU); ctx.stroke(); ctx.lineWidth = 1; }
  }

  function draw() {
    if (!W) return;
    const c = ink();
    ctx.clearRect(0, 0, W, H);
    if (c.bg) { ctx.fillStyle = c.bg; ctx.fillRect(0, 0, W, H); }
    ({ tree: drawTree, paths: drawPaths, steps: drawSteps })[view](c);
  }
  function card() {
    const o = orbit(n), top = Math.max(...o);
    $("czN").textContent = n.toLocaleString("en");
    $("czSteps").textContent = (o.length - 1).toLocaleString("en");
    $("czPeak").textContent = top.toLocaleString("en");
    $("czRatio").textContent = "× " + (top / n).toLocaleString("en", { maximumFractionDigits: top / n < 10 ? 1 : 0 });
    $("czOdd").textContent = o.filter(v => v % 2).length - 1;
    $("czErr").textContent = "";
  }
  function pick(m) {
    m = Math.floor(+m);
    if (!(m >= 1) || m > 1e12) { $("czErr").textContent = "Pick a whole number from 1 to 10¹²."; return; }
    n = m; $("czIn").value = m; card(); draw();
  }
  document.querySelectorAll("[data-cz]").forEach(b => b.addEventListener("click", () => pick(b.dataset.cz === "rand" ? 2 + Math.floor(Math.random() * 99998) : b.dataset.cz)));
  $("czIn").addEventListener("change", e => pick(e.target.value));
  $("czIn").addEventListener("keydown", e => { if (e.key === "Enter") pick(e.target.value); });
  document.querySelectorAll("[data-czv]").forEach(b => b.addEventListener("click", () => {
    view = b.dataset.czv;
    document.querySelectorAll("[data-czv]").forEach(x => x.setAttribute("aria-pressed", x === b));
    draw();
  }));
  cv.addEventListener("click", e => { // in the steps view, click a dot to pick that number
    if (view !== "steps") return;
    const b = cv.getBoundingClientRect(), L = 44, R = 30;
    const m = Math.round((e.clientX - b.left - L) / (W - L - R) * N_STEPS);
    if (m >= 1 && m <= N_STEPS) pick(m);
  });
  new ResizeObserver(() => { size(); draw(); }).observe(cv);
  new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  size(); card(); draw();
})();
