// Orrery of public GitHub repositories.
// Data: browser cache (1 h) -> GitHub API -> assets/data/repos.json snapshot.
// Distance from the centre grows with time since the last push (log scale),
// speed follows Kepler's third law (T^2 ∝ a^3), size is repo size, colour is language, moons are stars.
(() => {
  const USER = "rehabaam";
  const EXCLUDE = new Set(["rehabaam"]); // profile README repo
  const CACHE_KEY = "repos-v1", CACHE_MS = 36e5, DAY = 864e5;
  const LANG = { Go: "#00ADD8", Rust: "#dea584", Python: "#3572A5", "Jupyter Notebook": "#DA5B0B", Java: "#b07219",
    "Objective-C": "#438eff", Shell: "#89e051", CSS: "#663399", HTML: "#e34c26", JavaScript: "#f1e05a", Swift: "#F05138" };

  const $ = id => document.getElementById(id);
  const cv = $("orrery");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let bodies = [], sel = 0, hover = -1, W = 0, R = 0, col = {}, maxL = 1;
  const t0 = performance.now();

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

  function readCols() {
    const s = getComputedStyle(document.documentElement);
    for (const k of ["ink", "muted", "rule", "red", "blue"]) col[k] = s.getPropertyValue("--" + k).trim();
  }

  function build(repos) {
    const list = repos.filter(r => !r.fork && !EXCLUDE.has(r.name))
      .sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at));
    const days = list.map(r => Math.max(1, (Date.now() - new Date(r.pushed_at)) / DAY));
    maxL = Math.log(1 + Math.max(...days, 400));
    bodies = list.map((r, i) => ({ r, days: days[i], a: radius(days[i]), phase: (i * 2.39996) % (2 * Math.PI),
      size: 3 + 2.1 * Math.log10(r.size + 1), color: LANG[r.language] || "#8b8fa8", x: 0, y: 0 }));
    renderTable();
    select(0);
  }

  function renderTable() {
    const tb = $("rows");
    tb.textContent = "";
    bodies.forEach((b, i) => {
      const tr = document.createElement("tr");
      tr.dataset.i = i;
      tr.innerHTML = `<td><button type="button"></button></td><td><span class="lang"><span class="sw"></span><span class="l"></span></span></td><td>${ago(b.r.pushed_at)}</td><td class="num">${kb(b.r.size)}</td><td class="num">${b.r.stargazers_count}</td>`;
      tr.querySelector("button").textContent = b.r.name;
      tr.querySelector(".sw").style.background = b.color;
      tr.querySelector(".l").textContent = b.r.language || "–";
      tr.addEventListener("click", () => select(i));
      tb.append(tr);
    });
  }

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
    document.querySelectorAll("#rows tr").forEach(tr => tr.setAttribute("aria-selected", tr.dataset.i == i));
    if (reduce) draw(0);
  }

  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; R = W / 2;
    cv.width = W * dpr; cv.height = W * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(ms) {
    if (!W) return;
    const c = R, sec = ms / 1000, k = W / 520;
    ctx.clearRect(0, 0, W, W);
    ctx.font = '400 10px "IBM Plex Mono",monospace';
    ctx.textAlign = "left";
    for (const [d, label] of [[7, "1 week"], [30, "1 month"], [365, "1 year"], [1826, "5 years"]]) {
      const a = radius(d);
      if (a > .97) continue;
      ctx.strokeStyle = col.rule; ctx.setLineDash([2, 5]);
      ctx.beginPath(); ctx.arc(c, c, a * R, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = col.muted; ctx.fillText(label, c + 4, c - a * R - 4);
    }
    ctx.fillStyle = col.blue;
    ctx.beginPath(); ctx.arc(c, c, 6 * k, 0, 6.283); ctx.fill();
    bodies.forEach((b, i) => {
      const ang = b.phase + (reduce ? 0 : 2 * Math.PI * sec / period(b));
      b.x = c + Math.cos(ang) * b.a * R; b.y = c + Math.sin(ang) * b.a * R;
      const on = i === sel || i === hover, s = b.size * k;
      if (on) {
        ctx.strokeStyle = col.red; ctx.globalAlpha = i === sel ? .6 : .3;
        ctx.beginPath(); ctx.arc(c, c, b.a * R, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1;
      }
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, s, 0, 6.283); ctx.fill();
      for (let m = 0; m < b.r.stargazers_count; m++) {
        const ma = sec * 2 + m * Math.PI;
        ctx.fillStyle = col.ink;
        ctx.beginPath(); ctx.arc(b.x + Math.cos(ma) * (s + 6), b.y + Math.sin(ma) * (s + 6), 1.6, 0, 6.283); ctx.fill();
      }
      if (on) {
        ctx.strokeStyle = col.ink; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(b.x, b.y, s + 4, 0, 6.283); ctx.stroke(); ctx.lineWidth = 1;
        const right = b.x > c;
        ctx.font = '500 12px "IBM Plex Sans",sans-serif'; ctx.fillStyle = col.ink; ctx.textAlign = right ? "right" : "left";
        ctx.fillText(b.r.name, b.x + (right ? -(s + 8) : s + 8), b.y - s - 6);
      }
    });
  }

  function hit(e) {
    const rc = cv.getBoundingClientRect(), x = e.clientX - rc.left, y = e.clientY - rc.top;
    let best = -1, bd = 1e9;
    bodies.forEach((b, i) => {
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < Math.max(14, b.size * W / 520 + 8) && d < bd) { bd = d; best = i; }
    });
    return best;
  }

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

  cv.addEventListener("pointermove", e => { hover = hit(e); if (reduce) draw(0); });
  cv.addEventListener("pointerleave", () => { hover = -1; if (reduce) draw(0); });
  cv.addEventListener("click", e => { const i = hit(e); if (i >= 0) select(i); });
  addEventListener("resize", () => { size(); if (reduce) draw(0); });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { readCols(); if (reduce) draw(0); });
  new MutationObserver(() => { readCols(); if (reduce) draw(0); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  readCols(); size();
  load().then(() => { if (reduce) draw(0); });
  if (!reduce) (function loop(ms) { draw(ms - t0); requestAnimationFrame(loop); })(t0);
})();
