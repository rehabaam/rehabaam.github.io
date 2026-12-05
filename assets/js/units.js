// §2 playground: a tiny dimension-checked calculator. Every quantity carries exponents of the
// SI base dimensions [m, kg, s, A, K, mol]; adding unlike dimensions is an error, as it should be.
(() => {
  const input = document.getElementById("uIn");
  if (!input) return;
  const out = document.getElementById("uOut"), err = document.getElementById("uErr");
  const BASE = ["m", "kg", "s", "A", "K", "mol"];
  const q = (v, d = [0, 0, 0, 0, 0, 0]) => ({ v, d });
  const dim = s => { const d = [0, 0, 0, 0, 0, 0]; for (const [k, e] of s) d[BASE.indexOf(k)] = e; return d; };

  const U = {
    m: q(1, dim([["m", 1]])), km: q(1e3, dim([["m", 1]])), cm: q(1e-2, dim([["m", 1]])), mm: q(1e-3, dim([["m", 1]])), nm: q(1e-9, dim([["m", 1]])),
    au: q(1.495978707e11, dim([["m", 1]])), ly: q(9.4607304725808e15, dim([["m", 1]])), pc: q(3.0856775814913673e16, dim([["m", 1]])),
    kg: q(1, dim([["kg", 1]])), g: q(1e-3, dim([["kg", 1]])), t: q(1e3, dim([["kg", 1]])),
    s: q(1, dim([["s", 1]])), ms: q(1e-3, dim([["s", 1]])), min: q(60, dim([["s", 1]])), hr: q(3600, dim([["s", 1]])), day: q(86400, dim([["s", 1]])), yr: q(31557600, dim([["s", 1]])),
    A: q(1, dim([["A", 1]])), K: q(1, dim([["K", 1]])), mol: q(1, dim([["mol", 1]])),
    Hz: q(1, dim([["s", -1]])), N: q(1, dim([["kg", 1], ["m", 1], ["s", -2]])), J: q(1, dim([["kg", 1], ["m", 2], ["s", -2]])),
    W: q(1, dim([["kg", 1], ["m", 2], ["s", -3]])), Pa: q(1, dim([["kg", 1], ["m", -1], ["s", -2]])), C: q(1, dim([["A", 1], ["s", 1]])),
    V: q(1, dim([["kg", 1], ["m", 2], ["s", -3], ["A", -1]])), eV: q(1.602176634e-19, dim([["kg", 1], ["m", 2], ["s", -2]])),
    // constants (CODATA 2022)
    c: q(299792458, dim([["m", 1], ["s", -1]])), G: q(6.6743e-11, dim([["m", 3], ["kg", -1], ["s", -2]])),
    h: q(6.62607015e-34, dim([["kg", 1], ["m", 2], ["s", -1]])), "ħ": q(1.054571817e-34, dim([["kg", 1], ["m", 2], ["s", -1]])),
    hbar: q(1.054571817e-34, dim([["kg", 1], ["m", 2], ["s", -1]])), kB: q(1.380649e-23, dim([["kg", 1], ["m", 2], ["s", -2], ["K", -1]])),
    e: q(1.602176634e-19, dim([["A", 1], ["s", 1]])), me: q(9.1093837139e-31, dim([["kg", 1]])), mp: q(1.67262192595e-27, dim([["kg", 1]])),
    NA: q(6.02214076e23, dim([["mol", -1]])), g0: q(9.80665, dim([["m", 1], ["s", -2]])), pi: q(Math.PI), "π": q(Math.PI),
  };
  const NAMED = [["N", "force"], ["J", "energy"], ["W", "power"], ["Pa", "pressure"], ["C", "charge"], ["V", "voltage"], ["Hz", "frequency"]];
  const BASE_NAMES = { "1,0,0,0,0,0": "length", "0,1,0,0,0,0": "mass", "0,0,1,0,0,0": "time", "1,0,-1,0,0,0": "velocity", "1,0,-2,0,0,0": "acceleration",
    "0,0,0,0,0,0": "dimensionless", "1,1,-1,0,0,0": "momentum", "2,1,-1,0,0,0": "action" };
  const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹", ".": "·" };
  const sup = n => String(+n.toFixed(2)).split("").map(c => SUP[c] ?? c).join("");
  const unitStr = d => d.map((e, i) => e ? BASE[i] + (e === 1 ? "" : sup(e)) : "").filter(Boolean).join(" ");
  const same = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 1e-9);

  class E extends Error {}
  function tokens(s) {
    const t = [], re = /\s*(?:(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?)|([A-Za-zħπ_][A-Za-z0-9_]*)|(\*\*|[-+*/^()×·]))/y;
    let m; re.lastIndex = 0;
    while (re.lastIndex < s.length) {
      if (/^\s*$/.test(s.slice(re.lastIndex))) break;
      if (!(m = re.exec(s))) throw new E(`I don't understand "${s.slice(re.lastIndex).trim()[0]}".`);
      t.push(m[1] ? { n: +m[1] } : m[2] ? { id: m[2] } : { op: m[3] === "**" ? "^" : m[3] === "×" || m[3] === "·" ? "*" : m[3] });
    }
    return t;
  }
  function parse(src) {
    const parts = src.split(/\s+in\s+/);
    if (parts.length > 2) throw new E('Use "in" once, e.g. "1 ly in km".');
    const t = tokens(parts[0]); let i = 0;
    const peek = () => t[i], take = () => t[i++];
    const isOp = (o) => peek() && peek().op === o;
    function expr() {
      let a = term();
      while (isOp("+") || isOp("-")) {
        const o = take().op, b = term();
        if (!same(a.d, b.d)) throw new E(`You can't ${o === "+" ? "add" : "subtract"} ${unitStr(b.d) || "a pure number"} ${o === "+" ? "to" : "from"} ${unitStr(a.d) || "a pure number"}: the dimensions differ.`);
        a = q(o === "+" ? a.v + b.v : a.v - b.v, a.d);
      }
      return a;
    }
    function term() {
      let a = power();
      for (;;) {
        if (isOp("*")) { take(); const b = power(); a = q(a.v * b.v, a.d.map((x, k) => x + b.d[k])); }
        else if (isOp("/")) { take(); const b = power(); a = q(a.v / b.v, a.d.map((x, k) => x - b.d[k])); }
        else if (peek() && (peek().n !== undefined || peek().id || peek().op === "(")) { const b = power(); a = q(a.v * b.v, a.d.map((x, k) => x + b.d[k])); }
        else return a;
      }
    }
    function power() {
      const a = unary();
      if (isOp("^")) {
        take(); const b = unary();
        if (b.d.some(x => x)) throw new E("An exponent must be a pure number.");
        return q(Math.pow(a.v, b.v), a.d.map(x => x * b.v));
      }
      return a;
    }
    function unary() { if (isOp("-")) { take(); const a = unary(); return q(-a.v, a.d); } if (isOp("+")) { take(); } return atom(); }
    function atom() {
      const k = take();
      if (!k) throw new E("The expression ends too early.");
      if (k.n !== undefined) return q(k.n);
      if (k.op === "(") { const a = expr(); if (!isOp(")")) throw new E("A bracket is not closed."); take(); return a; }
      if (k.id === "sqrt") {
        if (!isOp("(")) throw new E("Write sqrt( … ).");
        const a = atom(); return q(Math.sqrt(a.v), a.d.map(x => x / 2));
      }
      if (k.id && U[k.id]) return U[k.id];
      if (k.id) throw new E(`Unknown unit or constant "${k.id}".`);
      throw new E(`Unexpected "${k.op}".`);
    }
    const r = expr();
    if (i < t.length) throw new E(`Unexpected "${t[i].op || t[i].id || t[i].n}".`);
    if (parts[1]) {
      const target = parse(parts[1]);
      if (!same(r.d, target.r.d)) throw new E(`Can't express ${unitStr(r.d) || "a pure number"} in ${parts[1].trim()}: the dimensions differ.`);
      return { r, as: parts[1].trim(), v: r.v / target.r.v };
    }
    return { r };
  }

  const fmt = v => {
    if (!isFinite(v)) return "∞";
    const a = Math.abs(v);
    if (a !== 0 && (a < 1e-3 || a >= 1e6)) {
      const [m, e] = v.toExponential(4).split("e");
      return `${+m} × 10${sup(+e)}`;
    }
    return (+v.toPrecision(5)).toLocaleString("en", { maximumFractionDigits: 6 });
  };

  function run() {
    const s = input.value.trim();
    err.textContent = ""; out.hidden = !s;
    if (!s) return;
    try {
      const { r, as, v } = parse(s);
      let main, alt = "";
      if (as) { main = `${fmt(v)} ${as}`; alt = `${fmt(r.v)} ${unitStr(r.d)}`; }
      else {
        const named = NAMED.find(([u]) => same(U[u].d, r.d));
        main = `${fmt(r.v)} ${named ? named[0] : unitStr(r.d)}`.trim();
        if (named) alt = `${unitStr(r.d)} · ${named[1]}`;
        else if (BASE_NAMES[r.d.join()]) alt = BASE_NAMES[r.d.join()];
      }
      out.innerHTML = "";
      const b = document.createElement("b"); b.textContent = main; out.append(b);
      if (alt) { const sm = document.createElement("span"); sm.textContent = alt; out.append(sm); }
      out.classList.remove("bad");
    } catch (e) {
      if (!(e instanceof E)) throw e;
      out.hidden = true; err.textContent = e.message;
    }
  }
  input.addEventListener("input", run);
  document.querySelectorAll("[data-u]").forEach(b => b.addEventListener("click", () => { input.value = b.dataset.u; run(); input.focus(); }));
  run();
})();
