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

const STEPS = buildSteps(
  {
    reqLabel: "GET /calls/42",
    agentLabel: "request",
    agent: ["Another client", "changes call 42"],
    db: "the data of the app",
    memEmpty: "nothing for this page",
    browser: { status: "about to load", turns: null },
    sock: null,
    A: { up: true, req: null, lv: null, subs: [], mem: null },
    B: { up: true, req: null, lv: null, subs: [], mem: null },
  },
  [
    ["First load", "The browser asks for /calls/42 with a normal HTTP GET. The load balancer sends the request to one node, here node A.",
      ["req", "lbA"], s => { s.browser.status = "loading"; s.A.req = ["GET /calls/42", "router finds CallLive"]; }],
    ["First load", "The process that handles the request calls mount/3 and handle_params/3 with connected? false. render/1 turns the assigns into full HTML.",
      ["dbA"], s => { s.A.req = ["mount: connected? false", "render: full HTML"]; }],
    ["First load", "The HTML goes back, so the page shows at once, before any socket. Nothing of the page stays on node A: no process and no assigns.",
      ["html"], s => { s.A.req = null; s.browser.status = "HTML shown, not live yet"; s.browser.turns = 12; }],
    ["First load", "The JavaScript of the page opens a websocket to /live. The load balancer can send it to the other node, here node B.",
      ["req", "lbB"], s => { s.reqLabel = "websocket /live"; s.browser.status = "connecting"; }],
    ["First load", "Node B starts one LiveView process for the tab. mount/3 and handle_params/3 run a second time, now with connected? true, and load the data again.",
      ["dbB"], s => { s.B.lv = { label: "tab 1 · CallLive", assigns: "assigns: call, 12 turns" }; }],
    ["First load", "The process stays alive, so the page now subscribes to call:42 on the PubSub of node B. The process sends the rendered page over the socket, and the page is live.",
      ["sockB<"], s => { s.sock = "B"; s.B.subs = ["call:42 → tab 1"]; s.browser.status = "live on node B"; }],
    ["Live updates", "Another client changes call 42 on node A, and the code broadcasts on call:42. PubSub sends the message over the cluster link to the subscriber on node B.",
      ["agent", "lbA", "link"], s => { s.A.req = ["request changes call 42", "broadcast on call:42"]; s.B.pubHot = true; }],
    ["Live updates", "handle_info/2 runs in the process on node B and changes the assigns. LiveView renders again and sends only the parts that changed: a diff. The browser patches the page.",
      ["sockB<"], s => { s.A.req = null; s.B.lv.assigns = "assigns: call, 13 turns"; s.browser.turns = 13; }],
    ["Live updates", "The user clicks End call. The click goes over the same socket as an event, and handle_event/3 runs in the same process. The reply is again a diff.",
      ["sockB"], s => { s.btn = true; s.B.lv.assigns = "handle_event: end_call"; }],
    ["A node stops", "A deploy stops node B. The process stops with the node, and its assigns and subscriptions are gone. The browser sees the socket close.",
      [], s => { s.B.up = false; s.B.lv = null; s.B.subs = []; s.sock = null; s.browser.status = "reconnecting"; }],
    ["A node stops", "The JavaScript connects again, and the load balancer sends the socket to node A. A new process runs mount/3 and handle_params/3 again, with connected? true, and subscribes again.",
      ["req", "lbA", "dbA"], s => { s.reqLabel = "websocket /live"; s.A.lv = { label: "tab 1 · CallLive", assigns: "assigns: call, 13 turns" }; s.A.subs = ["call:42 → tab 1"]; }],
    ["A node stops", "The page is live again, on node A. State that was only in the assigns, and not in the URL or the database, did not survive the move.",
      ["sockA<"], s => { s.sock = "A"; s.browser.status = "live on node A"; }],
  ]
);

const NODES = { A: { req: [36, 214, 190, 110], lv: [246, 214, 213, 110], mem: [36, 340, 190, 104], pub: [246, 340, 213, 104] },
  B: { lv: [541, 214, 213, 110], req: [774, 214, 190, 110], pub: [541, 340, 213, 104], mem: [774, 340, 190, 104] } };

function toSteps(states) {
  return states.map(s => {
    const proc = n => !!(s[n].up && s[n].lv);
    const texts = {
      brStatus: s.browser.status,
      brTurns: s.browser.turns == null ? "transcript: not shown yet" : `transcript: ${s.browser.turns} lines`,
      agentTitle: s.agent[0], agentSub: s.agent[1], agentLabel: s.agentLabel, reqLabel: s.reqLabel, dbSub: s.db,
    };
    const lists = {}, stopped = [], failed = [], hidden = [];
    for (const n of ["A", "B"]) {
      const node = s[n], down = !node.up, muted = text => [{ text, style: "muted" }];
      texts["title" + n] = `Node ${n}` + (down ? " · stopped" : "");
      texts[`lv${n}-title`] = proc(n) ? node.lv.label : "";
      texts[`lv${n}-sub`] = proc(n) ? node.lv.assigns : "";
      texts[`lv${n}-note`] = proc(n) ? "" : down ? "none: the node stopped" : "no LiveView process";
      lists["req" + n] = node.req ? node.req : muted(down ? "none: the node stopped" : "no request now");
      lists[`pub${n}-list`] = node.subs.length ? node.subs : muted(down ? "none: the node stopped" : "no subscriptions");
      lists["mem" + n] = node.mem && node.mem.length ? node.mem : muted(down ? "gone with the node" : s.memEmpty);
      if (!proc(n)) hidden.push(`lv${n}-proc`);
      if (down) { stopped.push("node" + n, `req${n}-panel`, `lv${n}-panel`, `mem${n}-panel`, "pub" + n); failed.push("title" + n); }
    }
    if (s.sock !== "A") hidden.push("sockA");
    if (s.sock !== "B") hidden.push("sockB");
    return {
      phase: s.scene, warning: s.scene !== states[0].scene, text: s.text,
      status: `LiveView processes now: node\u00a0A\u00a0${proc("A") ? 1 : 0} · node\u00a0B\u00a0${proc("B") ? 1 : 0}`,
      active: [...s.hot, ...(s.btn ? ["btn"] : []), ...(s.A.pubHot ? ["pubA"] : []), ...(s.B.pubHot ? ["pubB"] : [])],
      texts, lists, stopped, failed, hidden,
    };
  });
}

function nodeParts(n, x) {
  const b = NODES[n];
  const panel = (id, r, label) => ({ id, x: r[0], y: r[1], w: r[2], h: r[3], rx: 8, label });
  return {
    frames: [
      { id: "node" + n, x, y: 170, w: 455, h: 290 },
      panel(`req${n}-panel`, b.req, "Request processes"), panel(`lv${n}-panel`, b.lv, "LiveView processes"),
      panel(`mem${n}-panel`, b.mem, "Node memory"), panel("pub" + n, b.pub, "PubSub on this node"),
    ],
    texts: [
      { id: "title" + n, x: x + 16, y: 196, value: "Node " + n, style: "title" },
      { x: x + 439, y: 196, value: "one BEAM VM", anchor: "end" },
      { id: `lv${n}-note`, x: b.lv[0] + 12, y: b.lv[1] + 60, value: "" },
    ],
    boxes: [{ id: `lv${n}-proc`, x: b.lv[0] + 12, y: b.lv[1] + 32, w: b.lv[2] - 24, h: 62, title: "", sub: "", titleId: `lv${n}-title`, subId: `lv${n}-sub`, style: "solid" }],
    lists: [
      { id: "req" + n, x: b.req[0] + 12, y: b.req[1] + 52, gap: 20, style: "mono" },
      { id: `pub${n}-list`, x: b.pub[0] + 12, y: b.pub[1] + 44 },
      { id: "mem" + n, x: b.mem[0] + 12, y: b.mem[1] + 44 },
    ],
  };
}

const A = nodeParts("A", 20), B = nodeParts("B", 525);

module.exports = {
  id: "liveview-nodes",
  width: 1000,
  height: 590,
  label: "A browser tab, a load balancer and two nodes. The steps show where each request, process and subscription of one LiveView page lives.",
  frames: [
    { x: 20, y: 16, w: 260, h: 126, label: "Browser tab" },
    { x: 400, y: 30, w: 200, h: 62, rx: 8 },
    { x: 760, y: 30, w: 220, h: 62, rx: 8 },
    ...A.frames, ...B.frames,
    { x: 380, y: 500, w: 240, h: 70, shape: "cylinder" },
  ],
  boxes: [{ id: "btn", x: 188, y: 100, w: 80, h: 24, title: "End call", center: true }, ...A.boxes, ...B.boxes],
  texts: [
    { id: "brStatus", x: 36, y: 60, value: "" },
    { x: 36, y: 88, value: "Call 42 · in progress", style: "mono" },
    { id: "brTurns", x: 36, y: 112, value: "", style: "mono" },
    { x: 500, y: 56, value: "Load balancer", style: "label", anchor: "middle" },
    { x: 500, y: 76, value: "picks one node each time", anchor: "middle" },
    { id: "agentTitle", x: 870, y: 56, value: "", style: "label", anchor: "middle" },
    { id: "agentSub", x: 870, y: 76, value: "", anchor: "middle" },
    ...A.texts, ...B.texts,
    { x: 500, y: 535, value: "Postgres", style: "label", anchor: "middle" },
    { id: "dbSub", x: 500, y: 553, value: "", anchor: "middle" },
  ],
  lists: [...A.lists, ...B.lists],
  arrows: [
    { id: "req", path: "M280 60 H400", labels: [{ id: "reqLabel", x: 340, y: 50, text: "", anchor: "middle" }] },
    { id: "agent", path: "M760 60 H600", labels: [{ id: "agentLabel", x: 680, y: 50, text: "", anchor: "middle" }] },
    { id: "lbA", path: "M440 92 L392 170" },
    { id: "lbB", path: "M560 92 L608 170" },
    { id: "html", path: "M131 214 V142", labels: [{ x: 123, y: 166, text: "HTML", anchor: "end" }] },
    { id: "link", path: "M459 392 H541", both: true, labels: [{ x: 500, y: 376, text: "cluster", anchor: "middle" }, { x: 500, y: 416, text: "link", anchor: "middle" }] },
    { id: "dbA", path: "M300 460 L420 500" },
    { id: "dbB", path: "M700 460 L580 500" },
    { id: "sockA", path: "M240 142 L330 214", both: true, labels: [{ x: 300, y: 176, text: "websocket" }] },
    { id: "sockB", path: "M280 122 H500 V240 H541", both: true, labels: [{ x: 300, y: 114, text: "websocket" }] },
  ],
  steps: toSteps(STEPS),
};
