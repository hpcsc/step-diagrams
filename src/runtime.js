function mountDiagram(root, steps) {
  const reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const STEP_MS = 5600;
  const control = key => root.querySelector('[data-control="' + key + '"]');
  const prefix = root.id;
  const states = stepStates(steps);

  let index = 0, timer = null, shown = null;

  function render(animate) {
    const s = states[index], prev = animate ? shown : null;

    root.querySelectorAll("[data-id]").forEach(el => {
      const part = partState(s, el.dataset.id, el.dataset.optional === "true");
      for (const name of ["active", "failed", "stopped", "filled"]) el.classList.toggle(name, part[name]);
      if (part.hidden) el.setAttribute("hidden", "");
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
      const list = { x: +g.dataset.x, y: +g.dataset.y, gap: +g.dataset.gap, style: g.dataset.style, empty: g.dataset.empty };
      g.innerHTML = listItemsSvg(items, list);
      g.classList.toggle("changed", !!prev && JSON.stringify(prev.lists[id] || []) !== JSON.stringify(items));
    });

    root.querySelectorAll("[data-table]").forEach(g => {
      const id = g.dataset.table, rows = s.tables[id] || [];
      g.innerHTML = tableRowsSvg(rows, JSON.parse(g.dataset.layout));
      g.classList.toggle("changed", !!prev && JSON.stringify(prev.tables[id] || []) !== JSON.stringify(rows));
    });

    root.querySelectorAll("[data-arrow]").forEach(g => {
      const entry = s.active.find(a => a.id === g.dataset.id);
      const edge = g.querySelector(".edge"), marker = `url(#${prefix}-${entry ? "head-active" : "head"})`;
      edge.setAttribute("marker-end", marker);
      if (edge.hasAttribute("marker-start")) edge.setAttribute("marker-start", marker);
      const message = entry && (s.messages || {})[g.dataset.id];
      const middle = g.dataset.middle.split(" ").map(Number);
      g.querySelector(".dots").innerHTML = !entry ? "" : !reduce ? dotSvg(edge.getAttribute("d"), entry.reverse, message) : message ? messageSvg(message, ...middle) : "";
    });

    root.querySelectorAll("[data-badge]").forEach(g => {
      const id = g.dataset.badge, kind = (s.badges || {})[id];
      const entry = s.active.find(a => a.id === id);
      const place = (entry && entry.reverse ? g.dataset.backward : g.dataset.forward).split(" ").map(Number);
      g.innerHTML = kind && !s.hidden.includes(id) ? badgeSvg(kind, ...place) : "";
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
  return {
    play: () => { if (!reduce) setPlaying(true); },
    pause: () => setPlaying(false),
    reset: () => { setPlaying(false); go(0); },
  };
}

function mountPage() {
  const players = {};
  document.querySelectorAll("[data-diagram]").forEach(root => {
    const steps = JSON.parse(root.querySelector("script[type='application/json']").textContent);
    players[root.id] = mountDiagram(root, steps);
  });
  const panels = [...document.querySelectorAll("[role=tabpanel]")];
  const firstPlayer = scope => {
    const root = scope.querySelector("[data-diagram]:not([hidden])");
    return root ? players[root.id] : null;
  };
  document.querySelectorAll("[data-levels]").forEach(container => mountLevels(container, players));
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

function mountLevels(container, players) {
  const roots = [...container.querySelectorAll(":scope > [data-diagram]")];
  const crumbs = container.querySelector("[data-crumbs]");
  const titleOf = id => document.getElementById(id).dataset.title;
  let trail = [roots[0].id];

  function show() {
    const current = trail[trail.length - 1];
    for (const root of roots) {
      root.hidden = root.id !== current;
      players[root.id].pause();
    }
    crumbs.hidden = trail.length === 1;
    crumbs.innerHTML = trail
      .map((id, i) => (i === trail.length - 1 ? `<span aria-current="location" tabindex="-1">${esc(titleOf(id))}</span>` : `<button type="button" data-crumb="${i}">${esc(titleOf(id))}</button>`))
      .join('<span class="crumb-sep" aria-hidden="true">›</span>');
  }

  function open(id) {
    trail.push(id);
    show();
    players[id].reset();
    players[id].play();
    crumbs.querySelector("[aria-current]").focus({ preventScroll: true });
    const opened = document.getElementById(id);
    if (opened.getBoundingClientRect().top < 0) opened.scrollIntoView({ block: "start" });
  }

  container.addEventListener("click", event => {
    const crumb = event.target.closest("[data-crumb]");
    if (crumb) {
      const left = trail[Number(crumb.dataset.crumb) + 1];
      trail = trail.slice(0, Number(crumb.dataset.crumb) + 1);
      show();
      const parent = trail[trail.length - 1];
      players[parent].play();
      const opener = document.getElementById(parent).querySelector(`[data-opens="${left}"]`);
      if (opener) opener.focus({ preventScroll: true });
      return;
    }
    const part = event.target.closest("[data-opens]");
    if (part) open(part.dataset.opens);
  });
  container.addEventListener("keydown", event => {
    const part = event.target.closest && event.target.closest("[data-opens]");
    if (part && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      open(part.dataset.opens);
    }
  });
  show();
}

mountPage();
