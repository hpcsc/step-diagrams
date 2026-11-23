function mountLiveViewPlayer(root, steps, prefix) {
  const q = key => root.querySelector('[data-k="' + key + '"]');
  const reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const STEP_MS = 5600;
  const BOX = {
    A: { req: [36, 214, 190, 110], lv: [246, 214, 213, 110], mem: [36, 340, 190, 104], pub: [246, 340, 213, 104] },
    B: { lv: [541, 214, 213, 110], req: [774, 214, 190, 110], pub: [541, 340, 213, 104], mem: [774, 340, 190, 104] },
  };
  const esc = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const lines = (x, y, list, cls, gap) => list.map((t, i) => `<text x="${x}" y="${y + i * gap}" class="${cls}">${esc(t)}</text>`).join("");
  const note = (x, y, text) => `<text x="${x}" y="${y}" class="t-small">${esc(text)}</text>`;
  let index = 0, timer = null, shown = null;

  function region(key, html, changed) {
    const g = q(key);
    g.innerHTML = html;
    g.setAttribute("class", changed ? "flash" : "");
  }

  function render(animate) {
    const s = steps[index], prev = animate ? shown : null;
    const changed = pick => !!prev && JSON.stringify(pick(prev)) !== JSON.stringify(pick(s));

    q("br-status").textContent = s.browser.status;
    q("br-turns").textContent = s.browser.turns == null ? "transcript: not shown yet" : `transcript: ${s.browser.turns} lines`;
    q("br-turns").setAttribute("class", "t-mono" + (changed(x => x.browser.turns) ? " flash" : ""));
    q("br-btn").setAttribute("class", "btn" + (s.btn ? " on" : ""));
    q("agent-title").textContent = s.agent[0];
    q("agent-sub").textContent = s.agent[1];
    q("agent-label").textContent = s.agentLabel;
    q("req-label").textContent = s.reqLabel;
    q("db-sub").textContent = s.db;

    for (const n of ["A", "B"]) {
      const node = s[n], box = BOX[n], down = !node.up;
      q("node-" + n).classList.toggle("down", down);
      const title = q("title-" + n);
      title.textContent = `Node ${n}` + (down ? " · stopped" : "");
      title.setAttribute("class", "t-title" + (down ? " t-warn" : ""));

      const [rx, ry] = box.req;
      region("req-" + n, node.req ? lines(rx + 12, ry + 52, node.req, "t-mono", 20) : note(rx + 12, ry + 60, down ? "none: the node stopped" : "no request now"), changed(x => x[n].req));

      const [lx, ly, lw] = box.lv;
      region("lv-" + n, node.lv
        ? `<rect x="${lx + 12}" y="${ly + 32}" width="${lw - 24}" height="62" rx="6" class="proc"/>`
          + `<text x="${lx + 24}" y="${ly + 56}" class="t-ink-b">${esc(node.lv.label)}</text>`
          + `<text x="${lx + 24}" y="${ly + 78}" class="t-ink" style="font-size:11px">${esc(node.lv.assigns)}</text>`
        : note(lx + 12, ly + 60, down ? "none: the node stopped" : "no LiveView process"), changed(x => x[n].lv));

      const [px, py] = box.pub;
      region("pub-" + n, node.subs.length ? lines(px + 12, py + 44, node.subs, "t-list", 18) : note(px + 12, py + 50, down ? "none: the node stopped" : "no subscriptions"), changed(x => x[n].subs));
      q("pubbox-" + n).classList.toggle("hotbox", !!node.pubHot);

      const [mx, my] = box.mem;
      q("memlabel-" + n).textContent = s.memLabel;
      region("mem-" + n, node.mem && node.mem.length ? lines(mx + 12, my + 44, node.mem, "t-list", 18) : note(mx + 12, my + 50, down ? "gone with the node" : s.memEmpty), changed(x => x[n].mem));
    }

    root.querySelectorAll("[data-arrow]").forEach(g => {
      const id = g.dataset.arrow, entry = s.hot.find(h => h.replace("<", "") === id), hot = !!entry;
      if (id === "sockA" || id === "sockB") {
        if (s.sock === id.slice(-1)) g.removeAttribute("hidden");
        else g.setAttribute("hidden", "");
      }
      g.classList.toggle("hot", hot);
      const edge = g.querySelector(".edge"), marker = `url(#${prefix}-${hot ? "ahh" : "ah"})`;
      edge.setAttribute("marker-end", marker);
      if (edge.hasAttribute("marker-start")) edge.setAttribute("marker-start", marker);
      const reverse = hot && entry.endsWith("<") ? ' keyPoints="1;0" keyTimes="0;1" calcMode="linear"' : "";
      g.querySelector(".dotg").innerHTML = hot && !reduce
        ? `<circle class="lvdot" r="4.5"><animateMotion dur="1.4s" repeatCount="indefinite" path="${edge.getAttribute("d")}"${reverse}/></circle>`
        : "";
    });

    q("p-step").textContent = `Step ${index + 1} of ${steps.length}`;
    q("p-scene").textContent = s.scene;
    q("p-scene").classList.toggle("warn", s.scene !== steps[0].scene);
    q("p-text").textContent = s.text;
    const live = n => (s[n].up && s[n].lv ? 1 : 0);
    q("p-count").innerHTML = `<span>LiveView processes now:</span> <span>node A ${live("A")}</span> · <span>node B ${live("B")}</span>`;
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

function buildSteps(base, list) {
  let s = JSON.parse(JSON.stringify(base));
  return list.map(([scene, text, hot, patch]) => {
    s = JSON.parse(JSON.stringify(s));
    Object.assign(s, { scene, text, hot, btn: false });
    s.A.pubHot = false;
    s.B.pubHot = false;
    if (patch) patch(s);
    return s;
  });
}
