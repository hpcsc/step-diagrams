const QUEUES = [["ingestion", 2], ["dialing", 2], ["call_events", 1]];
const WORKER = {
  ingestion: "MyApp.Workers.IngestFile",
  dialing: "MyApp.Workers.PlaceCall",
  call_events: "MyApp.Workers.PublishCallEvent",
};
const PRODUCER_X = { A: [46, 178, 310], B: [566, 698, 830] };

const START = [
  ["insert", 101, "ingestion"], ["insert", 102, "ingestion"], ["insert", 103, "dialing"],
  ["insert", 104, "ingestion"], ["insert", 105, "call_events"],
  ["fetch", "A", 101], ["fetch", "B", 102], ["fetch", "A", 103],
];

const EVENTS = [
  { phase: "Normal work", act: [], active: [],
    text: "Three jobs run, one process for each. Rows 104 and 105 are available, and no node holds them yet." },
  { phase: "Normal work", act: [], active: ["link"],
    text: "Oban.Notifiers.PG sends a notice over the cluster link: the ingestion and call_events queues have new rows." },
  { phase: "Normal work", act: [["fetch", "A", 104], ["fetch", "B", 105]], active: ["fetchA", "fetchB"],
    text: "Each producer with a free slot fetches rows with FOR UPDATE SKIP LOCKED. Node A takes 104, and Node B takes 105. No row goes to both nodes." },
  { phase: "Normal work", act: [["insert", 106, "ingestion"], ["insert", 107, "ingestion"]], active: ["upA"],
    text: "Code on Node A inserts rows 106 and 107 for the ingestion queue." },
  { phase: "Normal work", act: [["fetch", "B", 106]], active: ["fetchB"],
    text: "Node B has one free ingestion slot, so it takes 106. Node A has no free ingestion slot. Now 4 ingestion jobs run, 2 on each node, and row 107 waits." },
  { phase: "Normal work", act: [["complete", 101]], active: ["upA"],
    text: "Job 101 returns :ok. Its process stops, row 101 becomes completed, and a slot on Node A is free." },
  { phase: "Normal work", act: [["fetch", "A", 107]], active: ["fetchA"],
    text: "Node A fetches row 107 into the free slot." },
  { phase: "Normal work", act: [["complete", 103], ["complete", 105]], active: ["upA", "upB"],
    text: "Jobs 103 and 105 finish, and their slots are free. The rows stay in the table as completed until the Pruner deletes them after 7 days." },
  { phase: "Node B stops", act: [["pause", "B"]], active: [],
    text: "A deploy sends SIGTERM to Node B, and OTP stops the VM. Oban stops fetching on Node B, so Node B takes no new rows. Its jobs get 25 s to finish." },
  { phase: "Node B stops", act: [["insert", 108, "ingestion"]], active: ["upA"],
    text: "Code on Node A inserts row 108. Node B is stopping, and Node A has no free ingestion slot, so row 108 waits." },
  { phase: "Node B stops", act: [["stop", "B"]], active: [],
    text: "Jobs 102 and 106 run longer than 25 s. Node B stops, and their processes stop with it. Rows 102 and 106 stay executing." },
  { phase: "Node B stops", act: [["start", "B"], ["fetch", "B", 108]], active: ["fetchB"],
    text: "The deploy starts a new task for Node B, and it takes row 108. It does not take rows 102 and 106, because no producer takes an executing row." },
  { phase: "Node B stops", act: [["rescue", 102], ["rescue", 106]], active: [],
    text: "60 minutes later, the Lifeline plugin finds rows 102 and 106 still executing. It makes them available again for a second attempt." },
  { phase: "Node B stops", act: [["fetch", "B", 102], ["complete", 104], ["fetch", "A", 106]], active: ["fetchA", "fetchB"],
    text: "Node B takes 102 into its free slot. On Node A, job 104 finishes, and Node A takes 106. The second attempts run." },
];

const emptyNode = () => ({ status: "up", replaced: false, slots: Object.fromEntries(QUEUES.map(([q, n]) => [q, Array(n).fill(null)])) });

function apply(state, [op, a, b]) {
  if (op === "insert") state.rows[a] = { id: a, queue: b, state: "available", node: null, slot: null, attempt: 1, lostOn: null, doneOn: null };
  if (op === "fetch") {
    const row = state.rows[b], slots = state.nodes[a].slots[row.queue], free = slots.indexOf(null);
    if (free < 0 || row.state !== "available") throw new Error(`the steps cannot fetch row ${b} on node ${a}`);
    slots[free] = b;
    Object.assign(row, { state: "executing", node: a, slot: free, lostOn: null });
  }
  if (op === "complete") {
    const row = state.rows[a];
    state.nodes[row.node].slots[row.queue][row.slot] = null;
    Object.assign(row, { state: "completed", doneOn: row.node, node: null, slot: null });
  }
  if (op === "pause") state.nodes[a].status = "stopping";
  if (op === "stop") {
    const node = state.nodes[a];
    for (const q of Object.keys(node.slots)) node.slots[q].forEach((id, i) => {
      if (id) { Object.assign(state.rows[id], { node: null, slot: null, lostOn: a }); node.slots[q][i] = null; }
    });
    node.status = "stopped";
  }
  if (op === "start") Object.assign(state.nodes[a], { status: "up", replaced: true });
  if (op === "rescue") Object.assign(state.rows[a], { state: "available", lostOn: null, attempt: state.rows[a].attempt + 1 });
}

const slotX = (name, qi, i) => {
  const bx = PRODUCER_X[name][qi], limit = QUEUES[qi][1];
  return limit === 2 ? [bx + 8, bx + 64][i] : bx + 36;
};
const slotIds = name => QUEUES.flatMap(([q, limit]) => Array.from({ length: limit }, (_, i) => `${name}-${q}-${i}`));

function nodeTitle(name, node) {
  if (node.status === "stopping") return `Node ${name} · stopping after SIGTERM`;
  if (node.status === "stopped") return `Node ${name} · stopped`;
  return node.replaced ? `Node ${name} · new task` : `Node ${name}`;
}

function rowItems(state) {
  const ids = Object.keys(state.rows).map(Number).sort((a, b) => a - b);
  const rows = ids.map(id => state.rows[id]);
  const stateStyle = r => (r.state === "available" ? "muted" : r.state === "completed" ? "done" : r.lostOn ? "failed" : "active");
  const takenBy = r => {
    const attempt = r.attempt > 1 ? ` · attempt ${r.attempt}` : "";
    if (r.state === "available") return { text: `no node yet${attempt}`, style: "muted" };
    if (r.state === "completed") return { text: `finished on Node ${r.doneOn}`, style: "muted" };
    if (r.lostOn) return { text: `no process: Node ${r.lostOn} stopped`, style: "failed" };
    return `Node ${r.node}, ${r.queue} slot ${r.slot + 1}${attempt}`;
  };
  return {
    "rows-id": rows.map(r => (r.state === "executing" ? { text: String(r.id), style: stateStyle(r) } : String(r.id))),
    "rows-queue": rows.map(r => r.queue),
    "rows-worker": rows.map(r => WORKER[r.queue]),
    "rows-state": rows.map(r => ({ text: r.state, style: stateStyle(r) })),
    "rows-taken": rows.map(takenBy),
  };
}

function statusLine(state) {
  return "Slots in use now: " + QUEUES.map(([queue, limit]) => {
    const live = Object.values(state.nodes).filter(n => n.status !== "stopped");
    const used = live.reduce((sum, n) => sum + n.slots[queue].filter(Boolean).length, 0);
    return [queue, used, "of", limit * live.length].join("\u00a0");
  }).join(" · ");
}

const NODE_B_PARTS = ["nodeB", "B-sub", "B-shown", "workersB", "B-workers-note", ...QUEUES.flatMap(([q]) => [`pB-${q}`, `B-q-${q}`, `st-B-${q}`]), ...slotIds("B")];

const state = { nodes: { A: emptyNode(), B: emptyNode() }, rows: {} };
START.forEach(a => apply(state, a));
const steps = EVENTS.map(event => {
  event.act.forEach(a => apply(state, a));
  const texts = {}, filled = [];
  for (const name of ["A", "B"]) {
    const node = state.nodes[name];
    texts["title" + name] = nodeTitle(name, node);
    for (const [queue, limit] of QUEUES) {
      texts[`st-${name}-${queue}`] = node.status === "stopping" ? `stopping · limit ${limit}` : node.status === "stopped" ? "stopped" : `producer · limit ${limit}`;
      node.slots[queue].forEach((job, i) => {
        const id = `${name}-${queue}-${i}`;
        texts[id + "-t"] = job ? `#${job}` : node.status === "stopped" ? "none" : "free";
        texts[id + "-s"] = job ? "process" : "";
        if (job) filled.push(id);
      });
    }
  }
  return {
    phase: event.phase,
    warning: event.phase !== "Normal work",
    text: event.text,
    status: statusLine(state),
    active: event.active,
    texts,
    filled,
    failed: state.nodes.B.status === "stopping" ? ["titleB", ...QUEUES.map(([q]) => `st-B-${q}`)] : state.nodes.B.status === "stopped" ? ["titleB"] : [],
    stopped: state.nodes.B.status === "stopped" ? NODE_B_PARTS : [],
    lists: rowItems(state),
  };
});

const node = (name, x) => {
  const n = name === "A";
  return {
    frames: [
      { id: "node" + name, x, y: 70, w: 420, h: 328 },
      ...QUEUES.map(([q], qi) => ({ id: `p${name}-${q}`, x: PRODUCER_X[name][qi], y: 132, w: 120, h: 130, rx: 8 })),
      { id: n ? undefined : "workersB", x: x + 16, y: 280, w: 388, h: 102, rx: 8, label: "Worker modules", style: "logical" },
    ],
    texts: [
      { id: "title" + name, x: x + 16, y: 98, value: "Node " + name, style: "title" },
      { id: n ? undefined : "B-sub", x: x + 16, y: 116, value: "ECS Fargate task · one BEAM VM", style: "muted" },
      { id: n ? undefined : "B-shown", x: x + 404, y: 98, value: "3 of 8 queues shown", anchor: "end" },
      ...QUEUES.flatMap(([q, limit], qi) => [
        { id: n ? undefined : `B-q-${q}`, x: PRODUCER_X[name][qi] + 12, y: 154, value: q, style: "code" },
        { id: `st-${name}-${q}`, x: PRODUCER_X[name][qi] + 12, y: 170, value: `producer · limit ${limit}` },
      ]),
      ...(n
        ? [
            { x: 58, y: 318, value: "code in the release, not processes" },
            { x: 58, y: 340, value: "MyApp.Workers.IngestFile", style: "mono" },
            { x: 58, y: 356, value: "MyApp.Workers.PlaceCall", style: "mono" },
            { x: 58, y: 372, value: "MyApp.Workers.PublishCallEvent …", style: "mono" },
          ]
        : [{ id: "B-workers-note", x: 578, y: 318, value: "the same code as Node A" }]),
    ].map(t => Object.fromEntries(Object.entries(t).filter(([, v]) => v !== undefined))),
    boxes: QUEUES.flatMap(([q, limit], qi) => Array.from({ length: limit }, (_, i) => {
      const id = `${name}-${q}-${i}`;
      return { id, x: slotX(name, qi, i), y: 182, w: 48, h: 64, title: "free", sub: "", titleId: id + "-t", subId: id + "-s", style: "logical", center: true };
    })),
  };
};
const A = node("A", 30), B = node("B", 550);

module.exports = {
  id: "oban",
  width: 1000,
  height: 768,
  label: "Two nodes, each with its own producer and slots for each queue, share one Postgres table of job rows. The steps change which slots hold a job process and which state each row has.",
  frames: [
    { x: 10, y: 8, w: 980, h: 752, rx: 12, label: "One deployment · ECS service, desired_count = 2", style: "group" },
    ...A.frames.map(f => (f.id ? f : (({ id, ...rest }) => rest)(f))),
    ...B.frames,
    { x: 30, y: 458, w: 940, h: 290 },
  ],
  boxes: [...A.boxes, ...B.boxes],
  texts: [
    ...A.texts,
    ...B.texts,
    { x: 46, y: 484, value: "Postgres", style: "title" },
    { x: 46, y: 502, value: "One database for the deployment. The oban_jobs rows stay when a process or a node stops.", style: "muted" },
    { x: 46, y: 530, value: "ID", style: "head" },
    { x: 96, y: 530, value: "QUEUE", style: "head" },
    { x: 210, y: 530, value: "WORKER", style: "head" },
    { x: 520, y: 530, value: "STATE", style: "head" },
    { x: 640, y: 530, value: "TAKEN BY", style: "head" },
  ],
  lists: [
    { id: "rows-id", x: 46, y: 558, gap: 24, style: "mono" },
    { id: "rows-queue", x: 96, y: 558, gap: 24, style: "mono" },
    { id: "rows-worker", x: 210, y: 558, gap: 24, style: "mono" },
    { id: "rows-state", x: 520, y: 558, gap: 24, style: "mono" },
    { id: "rows-taken", x: 640, y: 558, gap: 24, style: "plain" },
  ],
  arrows: [
    { id: "link", path: "M380 70 V54 H620 V70", both: true, labels: [{ x: 500, y: 46, text: "cluster link · Oban.Notifiers.PG", anchor: "middle" }] },
    { id: "fetchA", path: "M120 398 V456", labels: [{ x: 130, y: 421, text: "fetch rows, up to the free slots" }, { x: 130, y: 436, text: "FOR UPDATE SKIP LOCKED" }] },
    { id: "upA", path: "M370 458 V400", labels: [{ x: 380, y: 421, text: "insert rows" }, { x: 380, y: 436, text: "write results" }] },
    { id: "fetchB", path: "M640 398 V456", labels: [{ x: 650, y: 421, text: "fetch rows, up to the free slots" }, { x: 650, y: 436, text: "FOR UPDATE SKIP LOCKED" }] },
    { id: "upB", path: "M880 458 V400", labels: [{ x: 890, y: 421, text: "insert rows" }, { x: 890, y: 436, text: "write results" }] },
  ],
  steps,
};
