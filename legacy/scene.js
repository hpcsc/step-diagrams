function mountScene(root, steps, prefix) {
  const reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const STEP_MS = 5600;
  const q = key => root.querySelector('[data-k="' + key + '"]');
  const esc = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const states = [];
  let acc = { texts: {}, lines: {}, warn: [], dim: [] };
  for (const step of steps) {
    acc = {
      texts: { ...acc.texts, ...(step.set || {}) },
      lines: { ...acc.lines, ...(step.lines || {}) },
      warn: step.warn || acc.warn,
      dim: step.dim || acc.dim,
    };
    states.push({ ...step, ...acc, hot: step.hot || [], chips: step.chips || [] });
  }
  let index = 0, timer = null, shown = null;

  function render(animate) {
    const s = states[index], prev = animate ? shown : null;
    root.querySelectorAll("[data-chip]").forEach(g => {
      const id = g.dataset.chip;
      g.classList.toggle("hot", s.chips.includes(id));
      g.classList.toggle("warn", s.warn.includes(id));
      g.classList.toggle("dim", s.dim.includes(id));
    });
    root.querySelectorAll("[data-text]").forEach(t => {
      const id = t.dataset.text, value = s.texts[id] ?? t.dataset.init ?? "";
      const changed = !!prev && (prev.texts[id] ?? t.dataset.init ?? "") !== value;
      t.textContent = value;
      t.classList.toggle("flash", changed);
      t.classList.toggle("t-warn", (s.warnText || []).includes(id));
    });
    root.querySelectorAll("[data-lines]").forEach(g => {
      const id = g.dataset.lines, list = s.lines[id] || [], x = +g.dataset.x, y = +g.dataset.y, gap = +g.dataset.gap;
      const changed = !!prev && JSON.stringify(prev.lines[id] || []) !== JSON.stringify(list);
      g.innerHTML = list.length
        ? list.map((line, i) => `<text x="${x}" y="${y + i * gap}" class="t-list">${esc(line)}</text>`).join("")
        : `<text x="${x}" y="${y}" class="t-small">${esc(g.dataset.empty || "")}</text>`;
      g.setAttribute("class", changed ? "flash" : "");
    });
    root.querySelectorAll("[data-box]").forEach(r => r.classList.toggle("hotbox", (s.boxes || []).includes(r.dataset.box)));
    root.querySelectorAll("[data-arrow]").forEach(g => {
      const hot = s.hot.includes(g.dataset.arrow);
      g.classList.toggle("hot", hot);
      if (g.dataset.opt) {
        if (hot) g.removeAttribute("hidden");
        else g.setAttribute("hidden", "");
      }
      const edge = g.querySelector(".edge"), marker = `url(#${prefix}-${hot ? "ahh" : "ah"})`;
      edge.setAttribute("marker-end", marker);
      if (edge.hasAttribute("marker-start")) edge.setAttribute("marker-start", marker);
      g.querySelector(".dotg").innerHTML = hot && !reduce
        ? `<circle class="lvdot" r="4.5"><animateMotion dur="1.3s" repeatCount="indefinite" path="${edge.getAttribute("d")}"/></circle>`
        : "";
    });
    q("p-step").textContent = `Step ${index + 1} of ${states.length}`;
    q("p-scene").textContent = s.scene;
    q("p-scene").classList.toggle("warn", !!s.alarm);
    q("p-text").textContent = s.text;
    q("p-count").innerHTML = s.where ? `<span>Runs now in:</span> <span>${esc(s.where)}</span>` : "";
    q("p-prev").disabled = index === 0;
    q("p-next").disabled = index === states.length - 1;
    shown = s;
  }

  function go(next) {
    index = Math.max(0, Math.min(states.length - 1, next));
    render(true);
  }

  function setPlaying(on) {
    clearInterval(timer);
    timer = null;
    if (on) timer = setInterval(() => go(index === states.length - 1 ? 0 : index + 1), STEP_MS);
    q("p-play").textContent = on ? "Pause" : "Play";
  }

  q("p-play").addEventListener("click", () => {
    if (timer) return setPlaying(false);
    if (index === states.length - 1) go(0);
    setPlaying(true);
  });
  q("p-next").addEventListener("click", () => { setPlaying(false); go(index + 1); });
  q("p-prev").addEventListener("click", () => { setPlaying(false); go(index - 1); });
  q("p-restart").addEventListener("click", () => { setPlaying(false); go(0); });

  render(false);
  return { play: () => { if (!reduce) setPlaying(true); }, pause: () => setPlaying(false) };
}
