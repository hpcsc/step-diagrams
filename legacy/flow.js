function mountFlowPlayer(root, steps, prefix = "flow") {
  const q = key => root.querySelector('[data-k="' + key + '"]');
  const reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const STEP_MS = 5600;
  const esc = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  let index = 0, timer = null, shown = null;

  function setText(key, text, changed, base) {
    const el = q(key);
    el.textContent = text;
    el.setAttribute("class", base + (changed ? " flash" : ""));
  }

  function render(animate) {
    const s = steps[index], prev = animate ? shown : null;
    const changed = pick => !!prev && JSON.stringify(pick(prev)) !== JSON.stringify(pick(s));
    const p = s.page;

    setText("pg-status", p.status, changed(x => x.page.status), "t-small");
    setText("pg-call", `Call 42 · ${p.call}`, changed(x => x.page.call), "t-mono");
    setText("pg-body", p.tab === "events" ? `events: ${p.events}` : p.turns == null ? "transcript: not shown yet" : `transcript: ${p.turns} lines`, changed(x => [x.page.tab, x.page.turns]), "t-mono");
    if (q("pg-tab-t")) {
      q("pg-tab-t").setAttribute("class", "ptab" + (p.tab === "transcript" ? " cur" : ""));
      q("pg-tab-e").setAttribute("class", "ptab" + (p.tab === "events" ? " cur" : "") + (p.link ? " press" : ""));
    }
    if (q("pg-flash")) setText("pg-flash", p.flash || "", changed(x => x.page.flash), "t-small t-acc");
    q("pg-btn").setAttribute("class", "btn" + (p.btn ? " on" : ""));

    root.querySelectorAll("[data-duty]").forEach(t => t.classList.toggle("on", s.js.includes(t.dataset.duty)));
    root.querySelectorAll("[data-chip]").forEach(g => g.classList.toggle("hot", s.chips.includes(g.dataset.chip)));

    const assigns = q("assigns");
    assigns.innerHTML = s.assigns
      ? s.assigns.map((t, i) => `<text x="546" y="${484 + i * 20}" class="t-list">${esc(t)}</text>`).join("")
      : `<text x="546" y="494" class="t-small">no process yet</text>`;
    assigns.setAttribute("class", changed(x => x.assigns) ? "flash" : "");
    q("assignsbox").classList.toggle("hotbox", !!s.assignsHot);
    q("ps-sub").textContent = s.pubsub.sub;
    q("psbox").classList.toggle("hotbox", !!s.pubsub.hot);

    root.querySelectorAll("[data-arrow]").forEach(g => {
      const hot = s.hot.includes(g.dataset.arrow);
      g.classList.toggle("hot", hot);
      const edge = g.querySelector(".edge");
      edge.setAttribute("marker-end", `url(#${prefix}-${hot ? "ahh" : "ah"})`);
      g.querySelector(".dotg").innerHTML = hot && !reduce
        ? `<circle class="lvdot" r="4.5"><animateMotion dur="1.3s" repeatCount="indefinite" path="${edge.getAttribute("d")}"/></circle>`
        : "";
    });

    q("p-step").textContent = `Step ${index + 1} of ${steps.length}`;
    q("p-scene").textContent = s.scene;
    q("p-text").textContent = s.text;
    q("p-count").innerHTML = `<span>Runs now in:</span> <span>${esc(s.where)}</span>`;
    q("p-prev").disabled = index === 0;
    q("p-next").disabled = index === steps.length - 1;
    shown = s;
  }

  function go(next) {
    index = Math.max(0, Math.min(steps.length - 1, next));
    render(true);
  }

  function setPlaying(on) {
    clearInterval(timer);
    timer = null;
    if (on) timer = setInterval(() => go(index === steps.length - 1 ? 0 : index + 1), STEP_MS);
    q("p-play").textContent = on ? "Pause" : "Play";
  }

  q("p-play").addEventListener("click", () => {
    if (timer) return setPlaying(false);
    if (index === steps.length - 1) go(0);
    setPlaying(true);
  });
  q("p-next").addEventListener("click", () => { setPlaying(false); go(index + 1); });
  q("p-prev").addEventListener("click", () => { setPlaying(false); go(index - 1); });
  q("p-restart").addEventListener("click", () => { setPlaying(false); go(0); });

  render(false);
  return { play: () => { if (!reduce) setPlaying(true); }, pause: () => setPlaying(false) };
}
