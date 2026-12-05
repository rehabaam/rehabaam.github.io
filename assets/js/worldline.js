// Appendix A: my career as a worldline in a spacetime diagram. Time runs up; across is the field I worked in.
// Each event is a point on the worldline; "now" carries a future light cone: everything still reachable.
// Edit EVENTS to change the CV. `y` is the year (decimals allowed); `place` is optional.
(() => {
  const box = document.getElementById("worldline");
  if (!box) return;
  const FIELDS = ["physics", "telecom", "cloud", "data", "product"];
    const EVENTS = [
    { y: 2005, f: "physics", t: "Physics degree", d: "Damascus University, 2001–2005.", },
    { y: 2010, f: "telecom", t: "Telecom technologies", d: "Many years building and running telecom systems." },
    { y: 2017, f: "cloud", t: "Cloud services", d: "Services and backends in the cloud." },
    { y: 2022, f: "product", t: "Product owner, Vaisala", d: "Weather and environmental measurement." },
    { y: 2025.52, f: "data", t: "Data Scientist, DataScientest", d: "Paris – La Défense, July 2025. Project: Covid-19 in chest X-rays (§5)." },
    { y: 2026.93, f: "product", t: "Now", d: "Product owner at Vaisala.", now: true },
  ];
  const W = 640, H = 560, L = 64, R = 60, T = 40, B = 40;
  const y0 = Math.floor(EVENTS[0].y) - 1, y1 = Math.ceil(EVENTS[EVENTS.length - 1].y) + 7;
  const px = f => L + FIELDS.indexOf(f) / (FIELDS.length - 1) * (W - L - R), py = y => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
  const now = EVENTS[EVENTS.length - 1], nx = px(now.f), ny = py(now.y);
  const reach = ny - T; // to the top of the diagram
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="wlT"><title id="wlT">Career worldline: physics, then telecom, cloud, data science and product ownership; a light cone opens from now.</title>`;
  svg += `<defs><linearGradient id="wlCone" x1="0" y1="1" x2="0" y2="0"><stop offset="0" class="wl-cone-a"/><stop offset="1" class="wl-cone-b"/></linearGradient></defs>`;
  for (let y = Math.ceil(y0 / 5) * 5; y <= y1; y += 5) svg += `<line class="wl-grid" x1="${L}" x2="${W - R}" y1="${py(y)}" y2="${py(y)}"/><text class="wl-ax" x="${L - 10}" y="${py(y) + 4}" text-anchor="end">${y}</text>`;
  FIELDS.forEach(f => { svg += `<line class="wl-grid" x1="${px(f)}" x2="${px(f)}" y1="${T}" y2="${H - B}"/><text class="wl-ax" x="${px(f)}" y="${H - B + 22}" text-anchor="middle">${f}</text>`; });
  svg += `<text class="wl-ax" x="${L - 10}" y="${T - 14}" text-anchor="end">t ↑</text>`;
  // future light cone from now (45°: one field per year, so it shows what is in reach in the next few years)
  const k = 1; // the cone is drawn at 45°: in this diagram the "speed of light" is a choice of units
  svg += `<path class="wl-cone" d="M${nx} ${ny} L${nx - reach * k} ${T} L${nx + reach * k} ${T} Z" fill="url(#wlCone)"/>`;
  svg += `<path class="wl-cone-edge" d="M${nx - reach * k} ${T} L${nx} ${ny} L${nx + reach * k} ${T}"/>`;
  svg += `<text class="wl-cone-t" x="${nx}" y="${T + 18}" text-anchor="middle">future light cone</text>`;
  // the worldline: stays in a field (vertical), then moves to the next (a timelike step)
  let d = "";
  EVENTS.forEach((e, i) => { d += (i ? "L" : "M") + px(e.f) + " " + py(e.y) + " "; });
  svg += `<path class="wl-line" d="${d}"/>`;
  EVENTS.forEach((e, i) => {
    const x = px(e.f), y = py(e.y), right = x < W - 200;
    svg += `<g class="wl-ev${e.now ? " now" : ""}${e.ph ? " ph" : ""}" tabindex="0" data-i="${i}"><circle cx="${x}" cy="${y}" r="${e.now ? 6 : 5}"/>` +
      `<text x="${x + (right ? 12 : -12)}" y="${y + 4}" text-anchor="${right ? "start" : "end"}">${e.t}${e.ph ? " *" : ""}</text></g>`;
  });
  svg += `</svg>`;
  box.innerHTML = svg;
  const card = document.getElementById("wlCard");
  const show = i => {
    const e = EVENTS[i];
    card.innerHTML = `<p class="eyebrow">${e.now ? "Now" : (e.ph ? "Around " + Math.floor(e.y) + " *" : Math.floor(e.y))}</p><h3>${e.t}</h3><p>${e.d}</p>`;
    box.querySelectorAll(".wl-ev").forEach(g => g.classList.toggle("on", +g.dataset.i === i));
  };
  box.querySelectorAll(".wl-ev").forEach(g => {
    const i = +g.dataset.i;
    g.addEventListener("mouseenter", () => show(i)); g.addEventListener("focus", () => show(i)); g.addEventListener("click", () => show(i));
  });
  show(EVENTS.length - 1);
})();
