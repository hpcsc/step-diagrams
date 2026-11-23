function mountDiagram(root, steps) {
  const reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const STEP_MS = 5600;
  const control = key => root.querySelector('[data-control="' + key + '"]');
  const esc = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const prefix = root.id;

  const states = [];
  let carried = { texts: {}, lists: {}, failed: [], stopped: [], hidden: [], filled: [] };
  for (const step of steps) {
    carried = {
      texts: { ...carried.texts, ...(step.texts || {}) },
      lists: { ...carried.lists, ...(step.lists || {}) },
      failed: step.failed || carried.failed,
      stopped: step.stopped || carried.stopped,
      hidden: step.hidden || carried.hidden,
      filled: step.filled || carried.filled,
    };
    const active = (step.active || []).map(entry => ({ id: entry.replace(/<$/, ""), reverse: entry.endsWith("<") }));
    states.push({ ...step, ...carried, active });
  }

  let index = 0, timer = null, shown = null;

  function render(animate) {
    const s = states[index], prev = animate ? shown : null;
    const activeIds = new Set(s.active.map(a => a.id));

    root.querySelectorAll("[data-id]").forEach(el => {
      const id = el.dataset.id;
      el.classList.toggle("active", activeIds.has(id));
      el.classList.toggle("failed", s.failed.includes(id));
      el.classList.toggle("stopped", s.stopped.includes(id));
      el.classList.toggle("filled", s.filled.includes(id));
      const hide = s.hidden.includes(id) || (el.dataset.optional === "true" && !activeIds.has(id));
      if (hide) el.setAttribute("hidden", "");
      else el.removeAttribute("hidden");
    });

    root.querySelectorAll("[data-text]").forEach(el => {
      const id = el.dataset.text, value = s.texts[id] ?? el.dataset.value ?? "";
      const before = prev ? prev.texts[id] ?? el.dataset.value ?? "" : value;
      el.textContent = value;
      el.classList.toggle("changed", before !== value);
    });

    root.querySelectorAll("[data-list]").forEach(g => {
      const id = g.dataset.list, items = s.lists[id] || [];
      const x = +g.dataset.x, y = +g.dataset.y, gap = +g.dataset.gap, base = g.dataset.style;
      const changed = !!prev && JSON.stringify(prev.lists[id] || []) !== JSON.stringify(items);
      g.innerHTML = items.length
        ? items.map((item, i) => {
            const text = typeof item === "string" ? item : item.text;
            const style = typeof item === "string" ? "" : " t-" + item.style;
            return `<text x="${x}" y="${y + i * gap}" class="t-${base}${style}">${esc(text)}</text>`;
          }).join("")
        : `<text x="${x}" y="${y}" class="t-small">${esc(g.dataset.empty || "")}</text>`;
      g.classList.toggle("changed", changed);
    });

    root.querySelectorAll("[data-arrow]").forEach(g => {
      const entry = s.active.find(a => a.id === g.dataset.id);
      const edge = g.querySelector(".edge"), marker = `url(#${prefix}-${entry ? "head-active" : "head"})`;
      edge.setAttribute("marker-end", marker);
      if (edge.hasAttribute("marker-start")) edge.setAttribute("marker-start", marker);
      const reverse = entry && entry.reverse ? ' keyPoints="1;0" keyTimes="0;1" calcMode="linear"' : "";
      g.querySelector(".dots").innerHTML = entry && !reduce
        ? `<circle class="dot" r="4.5"><animateMotion dur="1.3s" repeatCount="indefinite" path="${edge.getAttribute("d")}"${reverse}/></circle>`
        : "";
    });

    control("step").textContent = `Step ${index + 1} of ${states.length}`;
    control("phase").textContent = s.phase || "";
    control("phase").classList.toggle("warning", !!s.warning);
    control("text").textContent = s.text || "";
    control("status").textContent = s.status || "";
    control("previous").disabled = index === 0;
    control("next").disabled = index === states.length - 1;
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
    control("play").textContent = on ? "Pause" : "Play";
  }

  control("play").addEventListener("click", () => {
    if (timer) return setPlaying(false);
    if (index === states.length - 1) go(0);
    setPlaying(true);
  });
  control("next").addEventListener("click", () => { setPlaying(false); go(index + 1); });
  control("previous").addEventListener("click", () => { setPlaying(false); go(index - 1); });
  control("restart").addEventListener("click", () => { setPlaying(false); go(0); });

  render(false);
  return { play: () => { if (!reduce) setPlaying(true); }, pause: () => setPlaying(false) };
}

function mountPage() {
  const players = {};
  document.querySelectorAll("[data-diagram]").forEach(root => {
    const steps = JSON.parse(root.querySelector("script[type='application/json']").textContent);
    players[root.id] = mountDiagram(root, steps);
  });
  const panels = [...document.querySelectorAll("[role=tabpanel]")];
  const firstPlayer = scope => {
    const root = scope.querySelector("[data-diagram]");
    return root ? players[root.id] : null;
  };
  if (!panels.length) {
    const player = firstPlayer(document);
    if (player) player.play();
    return;
  }
  const links = document.querySelectorAll("[data-tab]");
  function show() {
    const wanted = location.hash.slice(1);
    const current = panels.find(p => p.id === "tab-" + wanted) || panels[0];
    for (const panel of panels) panel.hidden = panel !== current;
    links.forEach(a => a.setAttribute("aria-selected", String("tab-" + a.dataset.tab === current.id)));
    for (const player of Object.values(players)) player.pause();
    const player = firstPlayer(current);
    if (player) player.play();
  }
  window.addEventListener("hashchange", show);
  show();
}

mountPage();
