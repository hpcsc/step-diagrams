const fs = require("fs");
const path = require("path");

const here = __dirname;
const obanFile = process.argv[2];
const voiceUrl = process.argv[3] || "";
const generalUrl = process.argv[4] || "";
const read = f => fs.readFileSync(path.join(here, f), "utf8");
const flowFigure = require("./flow-figure.js");
const sceneFigure = require("./scene-figure.js");
const TABS = require("./tabs.js");
const oban = fs.readFileSync(obanFile, "utf8");
const between = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error("missing " + a); return s.slice(i + a.length, j); };

const baseCss = between(oban, "<style>", "</style>");
let obanMain = between(oban, "<main>", "</main>");
let obanScript = between(oban, "<script>", "</script>");

obanMain = obanMain.replace(/\s*<header>[\s\S]*?<\/header>/, `
    <p class="lede">How Oban runs jobs in one Voice deployment. The data comes from <code>config/config.exs</code> and the Terraform variables for each deployment.</p>`);
const tail = `  render(false);
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduce) setPlaying(true);
})();`;
if (!obanScript.includes(tail)) throw new Error("oban script tail changed");
obanScript = obanScript.replace(tail, `  render(false);
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.pagePlayers = window.pagePlayers || {};
  window.pagePlayers.oban = { play: () => { if (!reduce) setPlaying(true); }, pause: () => setPlaying(false) };
})();`);

const extraCss = `
  [hidden] { display: none !important; }
  .tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--line); }
  .tabs a {
    padding: 8px 16px;
    margin-bottom: -1px;
    border: 1px solid transparent;
    border-bottom: none;
    border-radius: 8px 8px 0 0;
    color: var(--muted);
    font-weight: 600;
    text-decoration: none;
  }
  .tabs a[aria-selected="true"] { color: var(--fg); background: var(--surface); border-color: var(--line); }
  .tabs a:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .tabpanel { display: grid; gap: 36px; min-width: 0; }
  a { color: var(--accent); }
  .d .t-list { font-family: var(--mono); font-size: 10.5px; fill: var(--fg); }
  .d .phys.hotbox { stroke: var(--accent); stroke-width: 2.2; }
  .d .lvdot { fill: var(--accent); }
  .d .btn rect { fill: var(--bg); stroke: var(--muted); stroke-width: 1; transition: fill 0.3s; }
  .d .btn text { fill: var(--fg); font-size: 11px; }
  .d .btn.on rect { fill: var(--accent); stroke: var(--accent); }
  .d .btn.on text { fill: var(--accent-ink); }
  .facts { margin: 0; padding-left: 20px; display: grid; gap: 8px; max-width: 76ch; font-size: 14.5px; }
  td, th { vertical-align: top; }
  table.wide { min-width: 720px; }
  table.wide td { font-size: 13.5px; }
  .d .chip .chipbox { fill: var(--surface); stroke: var(--fg); stroke-width: 1.2; transition: fill 0.3s, stroke 0.3s; }
  .d .chip.hot .chipbox { fill: var(--accent); stroke: var(--accent); }
  .d .chip-t { font-family: var(--mono); font-size: 11.5px; font-weight: 600; }
  .d .chip-s { font-size: 10.5px; fill: var(--muted); }
  .d .chip.hot text { fill: var(--accent-ink); }
  .d .duty { fill: var(--muted); font-size: 11.5px; }
  .d .duty.on { fill: var(--accent); font-weight: 600; }
  .d .ptab { font-size: 12px; fill: var(--muted); }
  .d .ptab.cur { fill: var(--fg); font-weight: 600; text-decoration: underline; }
  .d .ptab.press { fill: var(--accent); }
  .d .chip.warn .chipbox { fill: var(--warn); stroke: var(--warn); }
  .d .chip.warn text { fill: var(--accent-ink); }
  .d .chip.dim { opacity: 0.38; }
  .d .chip.dim .chipbox { stroke-dasharray: 5 4; }
  .d .chip.logi .chipbox { fill: none; stroke-dasharray: 5 4; }
  .d .edge.dash { stroke-dasharray: 5 4; }
  .tabs { flex-wrap: wrap; }
  @media (prefers-reduced-motion: reduce) { .d .chip .chipbox { transition: none; } }
`;

function figure(P, label) {
  const arrow = (id, d, extra = "", both = false, hidden = false) =>
    `<g class="arrow" data-arrow="${id}"${hidden ? " hidden" : ""}><path d="${d}" class="edge" marker-end="url(#${P}-ah)"${both ? ` marker-start="url(#${P}-ah)"` : ""}/>${extra}<g class="dotg"></g></g>`;
  const node = (n, x, boxes) => `
          <g class="node" data-k="node-${n}">
            <rect x="${x}" y="170" width="455" height="290" rx="10" class="phys nodebox"/>
            <text x="${x + 16}" y="196" class="t-title" data-k="title-${n}">Node ${n}</text>
            <text x="${x + 439}" y="196" text-anchor="end" class="t-small">one BEAM VM</text>
            <rect x="${boxes.req[0]}" y="${boxes.req[1]}" width="${boxes.req[2]}" height="${boxes.req[3]}" rx="8" class="phys"/>
            <text x="${boxes.req[0] + 12}" y="${boxes.req[1] + 22}" class="t-label" style="font-size:12px">Request processes</text>
            <g data-k="req-${n}"></g>
            <rect x="${boxes.lv[0]}" y="${boxes.lv[1]}" width="${boxes.lv[2]}" height="${boxes.lv[3]}" rx="8" class="phys"/>
            <text x="${boxes.lv[0] + 12}" y="${boxes.lv[1] + 22}" class="t-label" style="font-size:12px">LiveView processes</text>
            <g data-k="lv-${n}"></g>
            <rect x="${boxes.mem[0]}" y="${boxes.mem[1]}" width="${boxes.mem[2]}" height="${boxes.mem[3]}" rx="8" class="phys"/>
            <text x="${boxes.mem[0] + 12}" y="${boxes.mem[1] + 22}" class="t-label" style="font-size:12px" data-k="memlabel-${n}">Node memory</text>
            <g data-k="mem-${n}"></g>
            <rect x="${boxes.pub[0]}" y="${boxes.pub[1]}" width="${boxes.pub[2]}" height="${boxes.pub[3]}" rx="8" class="phys" data-k="pubbox-${n}"/>
            <text x="${boxes.pub[0] + 12}" y="${boxes.pub[1] + 22}" class="t-label" style="font-size:12px">PubSub on this node</text>
            <g data-k="pub-${n}"></g>
          </g>`;
  return `
      <div class="lv-player" id="${P}">
        <div class="player">
          <div class="p-top">
            <span class="p-step" data-k="p-step"></span>
            <span class="p-scene" data-k="p-scene"></span>
            <span class="p-space"></span>
            <div class="p-btns">
              <button type="button" id="${P}-restart" data-k="p-restart">Restart</button>
              <button type="button" id="${P}-prev" data-k="p-prev">Previous</button>
              <button type="button" id="${P}-play" data-k="p-play" class="primary">Play</button>
              <button type="button" id="${P}-next" data-k="p-next">Next</button>
            </div>
          </div>
          <p class="p-text" data-k="p-text" aria-live="polite"></p>
          <p class="p-count" data-k="p-count"></p>
        </div>
        <div class="scroll">
          <svg class="d" viewBox="0 0 1000 590" role="img" aria-label="${label}">
            <defs>
              <marker id="${P}-ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="head"/></marker>
              <marker id="${P}-ahh" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="head-hot"/></marker>
            </defs>
            <rect x="20" y="16" width="260" height="126" rx="10" class="phys"/>
            <text x="36" y="40" class="t-label">Browser tab</text>
            <text x="36" y="60" class="t-small" data-k="br-status"></text>
            <text x="36" y="88" class="t-mono">Call 42 · in progress</text>
            <text x="36" y="112" class="t-mono" data-k="br-turns"></text>
            <g class="btn" data-k="br-btn"><rect x="188" y="100" width="80" height="24" rx="5"/><text x="228" y="116" text-anchor="middle">End call</text></g>

            <rect x="400" y="30" width="200" height="62" rx="8" class="phys"/>
            <text x="500" y="56" text-anchor="middle" class="t-label">Load balancer</text>
            <text x="500" y="76" text-anchor="middle" class="t-small">picks one node each time</text>

            <rect x="760" y="30" width="220" height="62" rx="8" class="phys"/>
            <text x="870" y="56" text-anchor="middle" class="t-label" data-k="agent-title"></text>
            <text x="870" y="76" text-anchor="middle" class="t-small" data-k="agent-sub"></text>
${node("A", 20, { req: [36, 214, 190, 110], lv: [246, 214, 213, 110], mem: [36, 340, 190, 104], pub: [246, 340, 213, 104] })}
${node("B", 525, { lv: [541, 214, 213, 110], req: [774, 214, 190, 110], pub: [541, 340, 213, 104], mem: [774, 340, 190, 104] })}
            <rect x="380" y="500" width="240" height="70" rx="10" class="phys"/>
            <text x="500" y="527" text-anchor="middle" class="t-label">Postgres</text>
            <text x="500" y="547" text-anchor="middle" class="t-small" data-k="db-sub"></text>

            ${arrow("req", "M280 60 H400", `<text x="340" y="50" text-anchor="middle" class="t-small" data-k="req-label"></text>`)}
            ${arrow("agent", "M760 60 H600", `<text x="680" y="50" text-anchor="middle" class="t-small" data-k="agent-label"></text>`)}
            ${arrow("lbA", "M440 92 L392 170")}
            ${arrow("lbB", "M560 92 L608 170")}
            ${arrow("html", "M131 214 V142", `<text x="123" y="166" text-anchor="end" class="t-small">HTML</text>`)}
            ${arrow("link", "M459 392 H541", `<text x="500" y="376" text-anchor="middle" class="t-small">cluster</text><text x="500" y="416" text-anchor="middle" class="t-small">link</text>`, true)}
            ${arrow("dbA", "M300 460 L420 500")}
            ${arrow("dbB", "M700 460 L580 500")}
            ${arrow("sockA", "M240 142 L330 214", `<text x="300" y="176" class="t-small">websocket</text>`, true, true)}
            ${arrow("sockB", "M280 122 L566 214", `<text x="290" y="158" class="t-small">websocket</text>`, true, true)}
          </svg>
        </div>
      </div>`;
}

const lvLegend = `
    <div class="legend" aria-label="Legend">
      <div><span class="sw phys"></span>Physical: a VM, a process, a socket or a row</div>
      <div><span class="sw logi"></span>Logical: a module, a hook or a router entry</div>
      <div><span class="sw proc"></span>LiveView process: lives while its socket is open</div>
    </div>`;

const generalTab = `
    <p class="lede">How a Phoenix LiveView page runs, in any app. The example is a call page, <code>CallLive</code> at <code>/calls/42</code>, on a deployment with 2 nodes.${voiceUrl ? ` For what Voice adds, see <a href="${voiceUrl}">LiveView in Voice</a>.` : ""}</p>
${lvLegend}
    <section>
      <h2>How a LiveView page works</h2>
      <figure>
${flowFigure()}
        <figcaption>The first render runs in a normal HTTP request and returns full HTML. The JavaScript client then joins over a websocket, and a LiveView process runs the same callbacks again and stays alive. After that, every change goes the same way: a callback changes the assigns, render/1 runs, and only a diff goes back to the browser.</figcaption>
      </figure>
    </section>

    <section>
      <h2>What is logical and what is physical</h2>
      <div class="tablewrap">
        <table class="wide">
          <thead><tr><th>Part</th><th>What it is</th><th>Logical or physical</th><th>Where and how long</th></tr></thead>
          <tbody>
            <tr><td>LiveView module</td><td>The code of a page: <code>mount</code>, <code>handle_params</code>, <code>handle_event</code>, <code>handle_info</code> and <code>render</code></td><td>Logical: code</td><td>In the release on each node</td></tr>
            <tr><td>Route and <code>live_session</code></td><td>The router entry that names the module, and the <code>on_mount</code> hooks of a group of routes</td><td>Logical: config</td><td>In the router</td></tr>
            <tr><td>Page request</td><td>One HTTP request that runs the first mount and returns full HTML</td><td>Physical, but short</td><td>Nothing of the page stays after the response</td></tr>
            <tr><td>Websocket</td><td>One connection from one browser tab</td><td>Physical</td><td>On one node, until the tab closes or the node stops</td></tr>
            <tr><td>LiveView process</td><td>One process for each LiveView on the open page</td><td>Physical</td><td>On the node of the websocket, while the socket is open</td></tr>
            <tr><td>Assigns</td><td>The state of the page</td><td>Physical: memory of that process</td><td>Lost when the process stops</td></tr>
            <tr><td>Subscription</td><td>The process listens to a PubSub topic</td><td>Physical: an entry in PubSub on that node</td><td>Removed when the process stops</td></tr>
            <tr><td>LiveComponent</td><td>A part of the page with its own state and events</td><td>Logical: it runs inside its parent process</td><td>No process of its own</td></tr>
            <tr><td>Hook</td><td>An <code>on_mount</code> or <code>attach_hook</code> function</td><td>Logical: code</td><td>Runs inside the request or the LiveView process</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section>
      <h2>One page on two nodes</h2>
      <figure>
${figure("lvg", "A browser tab, a load balancer and two nodes. The steps above show where each request, process and subscription of one LiveView page lives.")}
        <figcaption>Each node has its own processes and its own PubSub. The cluster link joins the PubSub of the two nodes. The first mount happens in a normal request, and the second mount happens in a process that stays. The steps shorten the time between them.</figcaption>
      </figure>
    </section>

    <section>
      <h2>The two mounts</h2>
      <div class="tablewrap">
        <table class="wide">
          <thead><tr><th></th><th>First mount: the page request</th><th>Second mount: the websocket</th></tr></thead>
          <tbody>
            <tr><td>Runs in</td><td>The process of one HTTP request, on any node</td><td>A new LiveView process, on the node of the socket</td></tr>
            <tr><td><code>connected?/1</code></td><td><code>false</code></td><td><code>true</code></td></tr>
            <tr><td>Sends</td><td>Full HTML, so the page shows before any JavaScript runs</td><td>The rendered page, and after that only diffs</td></tr>
            <tr><td>Subscriptions</td><td>None. The process does not stay, so it cannot receive a message.</td><td>Yes. The process stays and receives messages.</td></tr>
            <tr><td>Data reads</td><td>Yes. <code>mount</code> and <code>handle_params</code> run.</td><td>Yes, again. Heavy reads run twice, unless the code reads them only when connected.</td></tr>
            <tr><td>After it</td><td>Nothing of the page stays</td><td>The process lives until the socket closes</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section>
      <h2>The life of one tab</h2>
      <figure>
        <div class="scroll">
          <svg class="d" viewBox="0 0 1000 300" role="img" aria-label="The page request keeps nothing. The LiveView process on node B lives from the connect until node B stops. A new process starts on node A, and Postgres keeps the data the whole time.">
            <text x="280" y="26" text-anchor="middle" class="t-label">1 · page request</text>
            <text x="280" y="42" text-anchor="middle" class="t-small">full HTML, no process</text>
            <text x="430" y="26" text-anchor="middle" class="t-label">2 · connect</text>
            <text x="430" y="42" text-anchor="middle" class="t-small">a process starts on node B</text>
            <text x="580" y="26" text-anchor="middle" class="t-label">3 · live</text>
            <text x="580" y="42" text-anchor="middle" class="t-small">messages and events</text>
            <text x="730" y="26" text-anchor="middle" class="t-label">4 · node B stops</text>
            <text x="730" y="42" text-anchor="middle" class="t-small">process and assigns lost</text>
            <text x="880" y="26" text-anchor="middle" class="t-label">5 · reconnect</text>
            <text x="880" y="42" text-anchor="middle" class="t-small">a new process on node A</text>

            <line x1="20" y1="56" x2="980" y2="56" class="rule"/>
            <text x="20" y="86" class="t-label">Browser tab</text>
            <text x="20" y="102" class="t-small">what the user sees</text>
            <text x="280" y="92" text-anchor="middle" class="t-mono">loading, then HTML</text>
            <text x="430" y="92" text-anchor="middle" class="t-mono t-muted">connecting</text>
            <text x="580" y="92" text-anchor="middle" class="t-mono t-acc">live</text>
            <text x="730" y="92" text-anchor="middle" class="t-mono t-warn">reconnecting</text>
            <text x="880" y="92" text-anchor="middle" class="t-mono t-acc">live</text>

            <line x1="20" y1="120" x2="980" y2="120" class="rule"/>
            <text x="20" y="150" class="t-label">Node A</text>
            <text x="20" y="166" class="t-small">a request, then a process</text>
            <rect x="238" y="136" width="84" height="30" rx="6" class="phys"/>
            <text x="280" y="156" text-anchor="middle" class="t-small">request</text>
            <rect x="830" y="136" width="160" height="30" rx="6" class="proc"/>
            <text x="910" y="156" text-anchor="middle" class="t-ink">LiveView process</text>

            <line x1="20" y1="184" x2="980" y2="184" class="rule"/>
            <text x="20" y="214" class="t-label">Node B</text>
            <text x="20" y="230" class="t-small">the process of the tab</text>
            <rect x="390" y="200" width="340" height="30" rx="6" class="proc"/>
            <text x="560" y="220" text-anchor="middle" class="t-ink">LiveView process: the assigns live here</text>
            <text x="742" y="220" class="t-small">stops</text>

            <line x1="20" y1="248" x2="980" y2="248" class="rule"/>
            <text x="20" y="276" class="t-label">Postgres</text>
            <text x="20" y="292" class="t-small">physical · durable</text>
            <rect x="210" y="262" width="780" height="26" rx="6" class="phys"/>
            <text x="600" y="280" text-anchor="middle" class="t-small">the session and the data rows stay</text>
          </svg>
        </div>
        <figcaption>The page request keeps nothing. The process on node B lives from the connect until its node stops, and its assigns do not move to node A. The new process reads the URL and the database again.</figcaption>
      </figure>
    </section>

    <footer>
      <div>The mechanics are those of Phoenix LiveView. The page and topic names are examples.</div>
    </footer>`;

const head = (title) => `<title>${title}</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=IBM+Plex+Sans:wght@400;600&display=swap">
<style>${baseCss}${extraCss}</style>
`;

const engine = read("engine.js"), general = read("steps-general.js"), voice = read("steps-voice.js"), flow = read("flow.js"), flowSteps = read("flow-steps.js"), voiceFlowSteps = read("voice-flow-steps.js"), scene = read("scene.js");

const combinedBody = `<main>
  <header>
    <h1>Elixir and Phoenix Runtime</h1>
    <p class="lede">The parts of a Phoenix app and of the BEAM that run on each node. Each tab shows one of them step by step, with what a reader gets wrong without the picture.</p>
  </header>
  <nav class="tabs" role="tablist" aria-label="Topics">
    <a href="#oban" role="tab" data-tab="oban" aria-selected="true">Oban</a>
    <a href="#liveview" role="tab" data-tab="liveview" aria-selected="false">LiveView</a>${TABS.map(t => `
    <a href="#${t.id}" role="tab" data-tab="${t.id}" aria-selected="false">${t.tab}</a>`).join("")}
  </nav>
  <div class="tabpanel" id="tab-oban" role="tabpanel">${obanMain}</div>
  <div class="tabpanel" id="tab-liveview" role="tabpanel" hidden>${generalTab}
  </div>${TABS.map(t => `
  <div class="tabpanel" id="tab-${t.id}" role="tabpanel" hidden>
    <p class="lede">${t.lede}</p>
    <section>
      <h2>${t.title}</h2>
      <figure>
${sceneFigure(t.spec)}
        <figcaption>${t.caption}</figcaption>
      </figure>
    </section>
    <section>
      <h2>Good to know</h2>
      <ul class="facts">${t.facts.map(x => `
        <li>${x}</li>`).join("")}
      </ul>
    </section>
  </div>`).join("")}
</main>

<script>${obanScript}</script>
<script>
${engine}
${general}
window.pagePlayers = window.pagePlayers || {};
${flow}
${flowSteps}
const nodePlayer = mountLiveViewPlayer(document.getElementById("lvg"), GENERAL_STEPS, "lvg");
const flowPlayer = mountFlowPlayer(document.getElementById("flow"), FLOW_STEPS);
window.pagePlayers.liveview = { play: () => flowPlayer.play(), pause: () => { flowPlayer.pause(); nodePlayer.pause(); } };
${scene}
${TABS.map(t => `window.pagePlayers[${JSON.stringify(t.id)}] = mountScene(document.getElementById("sc-${t.id}"), ${JSON.stringify(t.steps)}, "sc-${t.id}");`).join("\n")}
(() => {
  const panels = Object.fromEntries([...document.querySelectorAll("[role=tabpanel]")].map(el => [el.id.slice(4), el]));
  const links = document.querySelectorAll("[data-tab]");
  function show() {
    const id = panels[location.hash.slice(1)] ? location.hash.slice(1) : "oban";
    for (const [key, el] of Object.entries(panels)) el.hidden = key !== id;
    links.forEach(a => a.setAttribute("aria-selected", String(a.dataset.tab === id)));
    for (const [key, player] of Object.entries(window.pagePlayers)) key === id ? player.play() : player.pause();
  }
  window.addEventListener("hashchange", show);
  show();
})();
</script>
`;
const combined = head("Elixir and Phoenix Runtime") + "\n" + combinedBody;
const standalone = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${head("Elixir and Phoenix Runtime")}<style>body { margin: 0; }</style>
</head>
<body>
${combinedBody}</body>
</html>
`;

const voicePage = `${head("LiveView in Voice")}
<main>
  <header>
    <h1>LiveView in Voice</h1>
    <p class="lede">How a LiveView page runs in InDebted Voice: the two nodes, the hooks, the checks and the rate-limit counts. The example page is <code>CallsLive.Show</code> at <code>/console/calls/:id</code>.${generalUrl ? ` For LiveView itself, see the <a href="${generalUrl}#liveview">general page</a>.` : ""}</p>
  </header>
${lvLegend}
  <section>
    <h2>How a LiveView page works in Voice</h2>
    <figure>
${flowFigure("voice")}
      <figcaption>The plugs, the live_session hooks and RateLimit.Hook are what Voice adds to plain LiveView. The rest is the same flow as in any Phoenix app: a callback changes the assigns, render/1 runs, and only a diff goes back to the browser.</figcaption>
    </figure>
  </section>

  <section>
    <h2>One page in Voice, on two nodes</h2>
    <figure>
${figure("lvv", "A browser tab, the load balancer and the two nodes of one Voice deployment. The steps above show the hooks, the checks and the counts for one call page.")}
      <figcaption>Every Voice deployment runs 2 nodes. The node memory box shows the rate-limit counters of this user: each counter is for one action, on one node. The call ID and the counts are examples.</figcaption>
    </figure>
  </section>

  <section>
    <h2>What runs at each moment</h2>
    <div class="tablewrap">
      <table class="wide">
        <thead><tr><th>Check</th><th>Page request</th><th>Connected mount</th><th>Each event</th><th>Session refresh</th></tr></thead>
        <tbody>
          <tr><td>Scope</td><td><code>fetch_current_scope</code> calls <code>Session.fetch</code>, which reads <code>auth_sessions</code></td><td><code>mount_current_scope</code> calls <code>Session.fetch</code> again</td><td>The scope in the assigns</td><td><code>Session.fetch</code> again, and the new scope replaces the old one</td></tr>
          <tr><td>IP range</td><td>The <code>AllowedIpRanges</code> plug</td><td><code>require_authenticated</code>, at the socket address</td><td>Not checked again</td><td>Checked again</td></tr>
          <tr><td>Permission</td><td>The <code>:tenant</code> plug, then <code>require_permission</code> with the same capture</td><td><code>require_permission</code>: <code>voice:tenant:read</code></td><td><code>handle_event</code> checks on its first lines, for example <code>can_calls_manage?</code></td><td>If the tenant or the permissions changed, the page goes to its landing page</td></tr>
          <tr><td>Rate limit</td><td><code>RateLimit.Plug</code> counts <code>{CallsLive.Show, :render}</code></td><td><code>RateLimit.Hook</code> counts <code>{CallsLive.Show, :mount}</code></td><td><code>RateLimit.Hook</code> counts <code>{CallsLive.Show, event}</code></td><td>Not counted</td></tr>
          <tr><td>Session updates</td><td>None</td><td><code>handle_session_updates</code> subscribes to <code>user_session:&lt;sid&gt;</code></td><td>None</td><td><code>session_refreshed</code> or <code>session_terminated</code> arrives here</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section>
    <h2>What is specific to Voice</h2>
    <ul class="facts">
      <li>Every LiveView uses <code>use VoiceWeb, :live_view</code>, which adds <code>VoiceWeb.RateLimit.Hook</code> as an <code>on_mount</code> hook (<code>lib/voice_web.ex</code>).</li>
      <li>Each rate-limit counter is for one action and one user, on one node: the key is <code>{action, subject}</code>. The subject is the WorkOS user ID, or the address before sign-in. With 2 nodes, a user can reach two times a limit (<code>VoiceWeb.RateLimit.check/2</code>).</li>
      <li>The tiers are 600 a minute by default, 30 for <code>:expensive</code> actions such as <code>force_end_call</code>, and 60 for sign-in (<code>lib/voice_web/rate_limit.ex</code>).</li>
      <li>The first <code>handle_params</code> after a mount is not counted. Each later change of the params is counted.</li>
      <li>A LiveComponent is counted only when its <code>mount</code> calls <code>RateLimit.Hook.attach_component/3</code>.</li>
      <li>The socket address comes from the last <code>x-forwarded-for</code> entry (<code>VoiceWeb.ClientAddress.of_socket/1</code>), and the IP check logs no address. The endpoint passes <code>:peer_data</code>, <code>:x_headers</code> and the session to the socket (<code>lib/voice_web/endpoint.ex</code>).</li>
      <li><code>app.js</code> falls back to long polling when the websocket does not open in 2.5 s (<code>longPollFallbackMs: 2500</code>).</li>
      <li><code>CallsLive.Show</code> subscribes in <code>handle_params</code>, once it is connected, to <code>call:&lt;id&gt;</code> and <code>tenant:&lt;id&gt;:calls</code>. Its <code>force_end_call</code> event needs <code>can_calls_manage?</code>, a stronger permission than the page.</li>
      <li>A session refresh on any node reaches every open page of that session over <code>user_session:&lt;sid&gt;</code>, across nodes. An address outside the ranges goes to <code>/auth/outside-allowed-ranges</code>. A change of tenant or permissions goes to the landing page. <code>session_terminated</code> goes to <code>/</code>.</li>
    </ul>
  </section>

  <footer>
    <div>Router and hooks: <code>lib/voice_web/router.ex</code>, <code>lib/voice_web/user_auth.ex</code>.</div>
    <div>Rate limits: <code>lib/voice_web/rate_limit.ex</code>, <code>lib/voice_web/rate_limit/plug.ex</code>, <code>lib/voice_web/rate_limit/hook.ex</code>.</div>
    <div>Sessions: <code>lib/voice/auth/session.ex</code>. The example page: <code>lib/voice_web/live/console/calls_live/show.ex</code>.</div>
  </footer>
</main>

<script>
${engine}
${voice}
${flow}
${voiceFlowSteps}
mountLiveViewPlayer(document.getElementById("lvv"), VOICE_STEPS, "lvv");
mountFlowPlayer(document.getElementById("vflow"), VOICE_FLOW_STEPS, "vflow").play();
</script>
`;

fs.mkdirSync(path.join(here, "out"), { recursive: true });
fs.writeFileSync(path.join(here, "out", "oban-and-liveview.html"), combined);
fs.writeFileSync(path.join(here, "out", "liveview-in-voice.html"), voicePage);
fs.writeFileSync(path.join(here, "out", "oban-and-liveview.standalone.html"), standalone);
console.log("built", combined.length, voicePage.length);
