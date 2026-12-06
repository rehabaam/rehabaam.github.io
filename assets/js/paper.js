// Light theme: the graph paper behind the page is spacetime too. The pointer is a small mass and the
// grid lines bend toward it, the same rule as the header figure but gentler. Only on devices with a
// mouse; touch screens keep the plain CSS grid.
(() => {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  const root = document.documentElement, reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cv = document.createElement("canvas");
  cv.id = "paper"; cv.setAttribute("aria-hidden", "true");
  document.body.prepend(cv);
  const ctx = cv.getContext("2d"), G = 24, STEP = 6, REACH = 320;
  let W = 0, H = 0, dpr = 1, col = "#d9e0ea", queued = false;
  const M = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4, s: 0, ts: 0 };

  const on = () => root.dataset.theme === "light";
  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!matchMedia("print").matches) col = getComputedStyle(root).getPropertyValue("--grid").trim() || col;
    draw();
  }
  // displacement toward the mass: grows as 1/r far out, vanishes at the centre
  function warp(x, y) {
    const dx = M.x - x, dy = M.y - y, r = Math.hypot(dx, dy) + 1;
    if (r > REACH * 1.6 || !M.s) return [x, y];
    const k = M.s * Math.min(1500 / (r + 60), r * .4) * Math.max(0, 1 - r / (REACH * 1.6));
    return [x + dx / r * k, y + dy / r * k];
  }
  function line(x0, y0, x1, y1) { // one grid line, sampled finely only near the mass
    const near = Math.abs(x0 === x1 ? x0 - M.x : y0 - M.y) < REACH * 1.6 && M.s > .01;
    if (!near) { ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); return; }
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / STEP);
    for (let i = 0; i <= n; i++) {
      const [p, q] = warp(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n);
      i ? ctx.lineTo(p, q) : ctx.moveTo(p, q);
    }
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    if (!on()) return;
    ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = .5; x <= W + G; x += G) line(x, -G, x, H + G);
    for (let y = .5; y <= H + G; y += G) line(-G, y, W + G, y);
    ctx.stroke();
  }
  function tick() {
    queued = false;
    const e = reduce ? 1 : .18;
    M.x += (M.tx - M.x) * e; M.y += (M.ty - M.y) * e; M.s += (M.ts - M.s) * (reduce ? 1 : .08);
    draw();
    if (Math.abs(M.tx - M.x) + Math.abs(M.ty - M.y) > .3 || Math.abs(M.ts - M.s) > .005) kick();
  }
  const kick = () => { if (!queued && on()) { queued = true; requestAnimationFrame(tick); } };

  addEventListener("pointermove", e => {
    if (M.s < .01) { M.x = e.clientX; M.y = e.clientY; }
    M.tx = e.clientX; M.ty = e.clientY; M.ts = 1; kick();
  }, { passive: true });
  document.addEventListener("pointerleave", () => { M.ts = 0; kick(); });
  addEventListener("blur", () => { M.ts = 0; kick(); });
  addEventListener("resize", size);
  new MutationObserver(() => { root.classList.toggle("paper-live", on()); size(); })
    .observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  root.classList.toggle("paper-live", on());
  size();
})();
