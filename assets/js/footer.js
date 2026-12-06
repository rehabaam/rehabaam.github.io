// Footer details: a constant that changes on click, how far light went while the page loaded,
// and tonight's Moon phase.
(() => {
  const $ = id => document.getElementById(id);

  // CODATA 2022 values (exact where the SI defines them)
  const K = [
    ["ℏ", "1.054 571 817… × 10⁻³⁴ J·s", "reduced Planck constant"],
    ["c", "299 792 458 m·s⁻¹", "speed of light, exact"],
    ["G", "6.674 30(15) × 10⁻¹¹ m³·kg⁻¹·s⁻²", "Newtonian constant of gravitation"],
    ["k<sub>B</sub>", "1.380 649 × 10⁻²³ J·K⁻¹", "Boltzmann constant, exact"],
    ["α⁻¹", "137.035 999 177(21)", "inverse fine-structure constant"],
    ["e", "1.602 176 634 × 10⁻¹⁹ C", "elementary charge, exact"],
    ["m<sub>e</sub>", "9.109 383 7139(28) × 10⁻³¹ kg", "electron mass"],
  ];
  const btn = $("konst");
  if (btn) {
    let i = 0;
    btn.addEventListener("click", () => {
      i = (i + 1) % K.length;
      const [sym, val, name] = K[i];
      btn.innerHTML = `<i>${sym}</i> = ${val}`;
      btn.title = name + " · click for another";
    });
  }

  // light travel during the page load
  const light = $("light");
  if (light) addEventListener("load", () => setTimeout(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const ms = Math.max(1, Math.round(nav ? nav.loadEventStart || nav.duration : performance.now()));
    const km = ms / 1000 * 299792.458, laps = km / 40075;
    light.textContent = `This page loaded in ${ms.toLocaleString("en")} ms. Light covers ${Math.round(km).toLocaleString("en")} km in that time: ` +
      (laps >= 1 ? `${laps.toFixed(1)} times around the Earth.` : `${Math.round(laps * 100)}% of the way around the Earth.`);
  }, 0));

  // Moon phase from the mean synodic month (good to within about a day)
  const moon = $("moon");
  if (moon) {
    const P = 29.530588853, NEW = Date.UTC(2000, 0, 6, 18, 14);
    const age = (((Date.now() - NEW) / 864e5) % P + P) % P, f = age / P;
    const lit = (1 - Math.cos(2 * Math.PI * f)) / 2;
    const names = ["New Moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full Moon", "Waning gibbous", "Last quarter", "Waning crescent"];
    const name = names[Math.round(f * 8) % 8];
    // terminator: an ellipse whose half-width is |cos| of the phase angle
    const r = 9, k = Math.cos(2 * Math.PI * f) * r, waxing = f < .5;
    const outer = waxing ? 1 : 0, inner = (f < .25 || f > .75) ? (waxing ? 0 : 1) : (waxing ? 1 : 0);
    const d = `M10 1 A${r} ${r} 0 0 ${outer} 10 19 A${Math.abs(k).toFixed(2)} ${r} 0 0 ${inner} 10 1Z`;
    moon.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" class="moon-dark"/><path d="${d}" class="moon-lit"/></svg>` +
      `<span>Moon tonight: ${name.toLowerCase()}, ${Math.round(lit * 100)}% lit.</span>`;
  }
})();

// Print: switch to the paper frame, open every note, and restore both afterwards.
(() => {
  const root = document.documentElement, fmt = d => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const pd = document.getElementById("printDate");
  // Printing switches to the light theme so the figures redraw in ink, then switches back. Safari does not
  // always fire afterprint, so the print media query and the next interaction also end the print.
  let printing = false, before = null, closed = [];
  const mq = matchMedia("print");
  function enter() {
    if (printing) return; printing = true;
    if (pd) pd.textContent = "printed " + fmt(new Date());
    before = root.dataset.theme; root.dataset.theme = "light";
    closed = [...document.querySelectorAll("details:not([open])")]; closed.forEach(d => d.open = true);
  }
  function leave() {
    if (!printing) return; printing = false;
    if (before) root.dataset.theme = before;
    closed.forEach(d => d.open = false); closed = [];
    // canvases were measured in the print layout: measure them again once the screen layout is back
    dispatchEvent(new Event("resize")); requestAnimationFrame(() => dispatchEvent(new Event("resize")));
  }
  addEventListener("beforeprint", enter);
  addEventListener("afterprint", leave);
  if (mq.addEventListener) mq.addEventListener("change", e => e.matches ? enter() : leave());
  const back = () => { if (printing && !mq.matches) setTimeout(() => { if (!mq.matches) leave(); }, 0); };
  ["focus", "pointermove", "pointerdown", "keydown", "scroll"].forEach(ev => addEventListener(ev, back, { passive: true }));
  const b = document.getElementById("printme");
  if (b) b.addEventListener("click", () => print());
})();

// Side notes in the margin: push a note down when it would overlap the one above it.
(() => {
  const wide = matchMedia("(min-width:1140px)");
  function place() {
    let floor = -1e9;
    document.querySelectorAll("section:not(.wide) .sn-body").forEach(n => {
      n.style.transform = "";
      if (!wide.matches) return;
      const r = n.getBoundingClientRect();
      if (!r.height) return;
      if (r.top < floor) n.style.transform = `translateY(${floor - r.top}px)`;
      floor = n.getBoundingClientRect().bottom + 10;
    });
  }
  addEventListener("load", place); addEventListener("resize", place); wide.addEventListener("change", place);
  document.addEventListener("toggle", place, true);
  if (document.fonts) document.fonts.ready.then(place);
})();
