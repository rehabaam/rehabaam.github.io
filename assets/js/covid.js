// §5 project: Covid-19 chest X-rays (github.com/rehabaam/ds_covid19_project).
// Fig. 4 compares every model from the notebooks on three set-ups; Fig. 5 shows what the best model's
// COVID recall and specificity mean for 1,000 patients at a chosen prevalence.
// Scores are copied from the notebook outputs (3.0 to 3.5).
(() => {
  const fig = document.getElementById("models");
  if (!fig) return;
  const $ = id => document.getElementById(id);
  const SETUPS = [
    { k: "bin", label: "COVID or not, full image", nb: "3.0 / 3.1", cls: "s-bin" },
    { k: "full", label: "4 classes, full image", nb: "3.2 / 3.3", cls: "s-full" },
    { k: "mask", label: "4 classes, lungs only", nb: "3.4 / 3.5", cls: "s-mask" },
  ];
  const CLASSES = ["Normal", "COVID", "Viral pneumonia", "Lung opacity"];
  // accuracy, macro F1, per-class recall [Normal, COVID, Viral, Opacity]; null where the notebook has no reliable report
  const M = [
    { name: "Logistic regression", kind: "14 texture features", bin: [.737, .74], full: [.655, .62, [.68, .54, .78, .65]], mask: [.610, .54, [.69, .29, .76, .63]] },
    { name: "SVM, linear kernel", kind: "14 texture features", bin: [.743, .74], full: [.649, .62, [.60, .66, .85, .68]], mask: [.594, .56, [.60, .53, .86, .56]] },
    { name: "SVM, RBF kernel", kind: "14 texture features", bin: [.815, .81], full: [.743, .73, [.72, .78, .93, .72]], mask: [.617, .58, [.60, .64, .85, .58]] },
    { name: "Random forest", kind: "14 texture features", bin: [.813, .81], full: [.758, .75, [.83, .71, .67, .68]], mask: [.686, .60, [.85, .42, .41, .63]] },
    { name: "CatBoost", kind: "14 texture features", bin: [.816, .82], full: [.728, .71, [.70, .78, .89, .70]], mask: [.620, .57, [.64, .58, .80, .57]] },
    { name: "CNN", kind: "convolutional network on the images", bin: [.512, null], full: [.782, null], mask: [.919, .92, [.93, .86, 1.0, .88]] },
    { name: "Transfer learning", kind: "pre-trained network, fine-tuned", bin: [.875, null], full: [.897, null], mask: [.793, null] },
  ];
  const LO = .5, HI = 1;
  let sel = { m: 5, s: "mask" };

  function render() {
    const pos = v => ((v - LO) / (HI - LO) * 100).toFixed(2) + "%";
    fig.innerHTML = `<div class="m-axis"><span></span><div>${[.5, .6, .7, .8, .9, 1].map(v => `<i style="left:${pos(v)}">${Math.round(v * 100)}%</i>`).join("")}</div></div>` +
      M.map((m, i) => `<div class="m-row"><span class="m-name">${m.name}</span><div class="m-track">` +
        SETUPS.map(s => `<button type="button" class="m-dot ${s.cls}${sel.m === i && sel.s === s.k ? " on" : ""}" style="left:${pos(m[s.k][0])}" data-m="${i}" data-s="${s.k}" aria-label="${m.name}, ${s.label}: ${(m[s.k][0] * 100).toFixed(1)}% accuracy"></button>`).join("") +
        `</div></div>`).join("");
    fig.querySelectorAll(".m-dot").forEach(b => b.addEventListener("click", () => { sel = { m: +b.dataset.m, s: b.dataset.s }; render(); card(); }));
  }
  function card() {
    const m = M[sel.m], s = SETUPS.find(x => x.k === sel.s), [acc, f1, rec] = m[sel.s];
    $("mName").textContent = m.name;
    $("mKind").textContent = `${m.kind} · ${s.label}`;
    $("mAcc").textContent = (acc * 100).toFixed(1) + "%";
    $("mF1").textContent = f1 === null ? "not reported" : f1.toFixed(2);
    $("mNb").textContent = "notebook " + s.nb;
    $("mRec").innerHTML = rec ? CLASSES.map((c, k) => `<div class="r-row"><span>${c}</span><div class="r-bar"><i style="width:${rec[k] * 100}%"></i></div><b>${Math.round(rec[k] * 100)}%</b></div>`).join("")
      : `<p class="fate small">No per-class report for this run: the scores printed after training and the per-class table in the notebook do not agree, so only the test accuracy is shown.</p>`;
  }
  render(); card();

  // ---- Fig. 5: base rates --------------------------------------------------
  // COVID vs everything else for the lungs-only CNN, from its report on 8,156 balanced test images:
  // recall 0.86; precision 0.93 with 2,039 COVID and 6,117 other images gives a specificity of about 0.978.
  const SENS = .86, TP = SENS * 2039, FP = TP / .93 - TP, SPEC = 1 - FP / 6117;
  const grid = $("bgrid");
  if (!grid) return;
  const prev = $("b_prev");
  function base() {
    const p = +prev.value / 100, n = 1000;
    const sick = Math.round(p * n), tp = Math.round(sick * SENS), fn = sick - tp, fp = Math.round((n - sick) * (1 - SPEC)), tn = n - sick - fp;
    $("b_prevv").textContent = (+prev.value) + "%";
    $("b_tp").textContent = tp; $("b_fn").textContent = fn; $("b_fp").textContent = fp; $("b_tn").textContent = tn;
    const ppv = tp + fp ? tp / (tp + fp) : 0;
    $("b_ppv").textContent = Math.round(ppv * 100) + "%";
    $("b_say").textContent = `Of the ${tp + fp} people the model flags, ${tp} have Covid-19. ` +
      (ppv < .5 ? "Most flags are false alarms, because healthy people vastly outnumber sick ones." : ppv < .9 ? "A flag is a strong hint, not a diagnosis." : "At this prevalence a flag is very likely right.");
    const cells = [].concat(Array(tp).fill("tp"), Array(fn).fill("fn"), Array(fp).fill("fp"), Array(tn).fill("tn"));
    grid.innerHTML = cells.map(c => `<i class="${c}"></i>`).join("");
  }
  prev.addEventListener("input", base);
  $("b_spec").textContent = (SPEC * 100).toFixed(1) + "%";
  base();
})();
