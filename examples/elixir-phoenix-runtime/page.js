const oban = require("./diagrams/oban");
const liveviewFlow = require("./diagrams/liveview-flow");
const liveviewNodes = require("./diagrams/liveview-nodes");

const LEGEND_OBAN = [
  ["panel", "Physical: a VM, a process or a row"],
  ["logical", "Logical: a group, a counter or code"],
  ["solid", "Job process: exists only while its job runs"],
];
const LEGEND_LIVEVIEW = [
  ["panel", "Physical: a VM, a process, a socket or a row"],
  ["logical", "Logical: a module, a hook or a router entry"],
  ["solid", "LiveView process: lives while its socket is open"],
];

const CONCEPTS = [
  {
    "id": "supervision",
    "tab": "Supervision",
    "title": "A supervision tree: start, crash, shutdown",
    "lede": "How a supervisor starts its children, restarts one that crashes, gives up after too many crashes, and stops everything in reverse order at shutdown.",
    "caption": "The children start from left to right and stop from right to left. A restart starts a child from init/1, so the child loses what it had in memory.",
    "facts": [
      "<code>one_for_one</code> restarts only the child that crashed. <code>rest_for_one</code> also restarts the children after it, and <code>one_for_all</code> restarts all of them.",
      "Each child has a restart type: <code>:permanent</code> restarts always, <code>:transient</code> only after an abnormal exit, and <code>:temporary</code> never.",
      "A worker gets 5 s to stop by default. A child that is itself a supervisor gets <code>:infinity</code>, so that its own children can stop first.",
      "<code>terminate/2</code> runs at shutdown only when the process traps exits. Do not put important cleanup only there."
    ]
  },
  {
    "id": "genserver",
    "tab": "GenServer",
    "title": "A GenServer: call, cast and info",
    "lede": "How messages from several callers wait in one mailbox, and why one slow callback makes every caller wait.",
    "caption": "The server is one process. It takes one message from its mailbox, runs one callback, and only then takes the next message.",
    "facts": [
      "A GenServer is one process. Its state lives in the memory of that process, and it handles one message at a time.",
      "<code>call/3</code> waits for a reply, 5 s by default. <code>cast/2</code> does not wait. Any other message goes to <code>handle_info/2</code>.",
      "A slow callback makes every caller wait. Move slow work to a Task, or finish slow setup in <code>handle_continue/2</code> after <code>init/1</code>.",
      "If the process crashes, its state is gone, and the supervisor starts it again from <code>init/1</code>."
    ]
  },
  {
    "id": "ecto",
    "tab": "Ecto pool",
    "title": "Ecto: Repo, connection pool and transactions",
    "lede": "How a query borrows a connection from the pool, why a transaction holds its connection, and what happens when the pool is full.",
    "caption": "Repo is a module, so each query runs in the process that calls it. The pool lends a connection for one query or for one whole transaction.",
    "facts": [
      "<code>Repo</code> is a module, not a process. A query runs in the process that calls it, and that process borrows a connection from the pool.",
      "<code>pool_size</code> is for each node. Two nodes with <code>pool_size</code> 10 open 20 connections to Postgres.",
      "A transaction holds its connection until <code>COMMIT</code> or <code>ROLLBACK</code>. Do slow work, such as HTTP calls, outside the transaction.",
      "An <code>Ecto.Multi</code> runs all its steps in one transaction. If one step fails, no step is kept."
    ]
  },
  {
    "id": "config",
    "tab": "Config",
    "title": "Config: build time and boot time",
    "lede": "Which config files run when you build the release, which one runs each time a node starts, and what a change of each one needs.",
    "caption": "config.exs and the files it imports run once, at build time. runtime.exs runs at every boot, on every node, with the environment of that node.",
    "facts": [
      "<code>config.exs</code> and the files it imports run at build time. <code>runtime.exs</code> runs at every boot, also inside a release.",
      "<code>Application.compile_env/3</code> and module attributes read the config at compile time. Read values that differ between deployments in <code>runtime.exs</code>.",
      "At boot, a release checks that no value read by <code>compile_env</code> changed, and stops the boot if one did."
    ]
  },
  {
    "id": "tasks",
    "tab": "Tasks",
    "title": "Tasks, links and monitors",
    "lede": "Three ways to run work in another process, and which process crashes when that work crashes.",
    "caption": "A link joins the fate of two processes. A monitor only reports a crash. A LiveView turns a crash of its task into {:exit, reason}.",
    "facts": [
      "A link joins two processes: when one exits with an error, the other exits too, unless it traps exits. A monitor goes one way and only sends a <code>:DOWN</code> message.",
      "Use <code>Task.async/1</code> only when the caller must fail together with the task.",
      "<code>Task.Supervisor.async_nolink/2</code> and <code>start_async/3</code> keep the caller alive when the task crashes."
    ]
  },
  {
    "id": "telemetry",
    "tab": "Telemetry",
    "title": "Telemetry handlers",
    "lede": "Where a telemetry handler runs, what a slow handler costs, and what happens to a handler that raises.",
    "caption": "A handler is not a separate process. :telemetry.execute/3 calls each handler, one after the other, in the process that emits the event.",
    "facts": [
      "A handler runs in the process that emits the event, in order. Keep handlers fast, and send slow work to another process.",
      "A handler that raises is detached, and it stays detached. Only a log line shows it.",
      "Attach a handler as a capture of a module function, for example <code>&amp;MyApp.Metrics.handle_event/4</code>. telemetry logs a warning for an anonymous function."
    ]
  },
  {
    "id": "plug",
    "tab": "Plug",
    "title": "The Plug pipeline",
    "lede": "How one request passes through the endpoint, the router and its pipeline, and how one plug can stop the rest with halt/1.",
    "caption": "Each plug takes a conn and returns a conn. The endpoint plugs run for every request; the plugs of a pipeline run only for the routes of their scope.",
    "facts": [
      "A plug is a module with <code>init/1</code> and <code>call/2</code>, or a function that takes a conn and options.",
      "The endpoint plugs run for every request. The plugs of a pipeline run only for the routes of its scope.",
      "<code>halt/1</code> stops the later plugs, but it does not send a response. Send one first, for example with <code>redirect/2</code>."
    ]
  },
  {
    "id": "livecomponent",
    "tab": "LiveComponent",
    "title": "A LiveComponent",
    "lede": "Where a LiveComponent keeps its state, which callbacks run when, and why it has no process of its own.",
    "caption": "A LiveComponent is code and state inside the parent LiveView process. It gets events with phx-target={@myself}, and new values with send_update/3.",
    "facts": [
      "A LiveComponent is a module. Each instance lives in the parent process, with its own assigns under its id.",
      "<code>mount/1</code> runs once for each id. <code>update/2</code> runs when the parent renders the component with changed attributes, and on <code>send_update/3</code>.",
      "Send events to the component with <code>phx-target={@myself}</code>."
    ]
  }
];

const conceptTab = c => ({
  id: c.id,
  label: c.tab,
  blocks: [
    { html: `<p class="lede">${c.lede}</p>` },
    { diagram: require(`./diagrams/${c.id}`), title: c.title, caption: c.caption },
    { facts: c.facts },
  ],
});

module.exports = {
  title: "Elixir and Phoenix Runtime",
  intro: "The parts of a Phoenix app and of the BEAM that run on each node. Each tab shows one of them step by step, with what a reader gets wrong without the picture.",
  tabs: [
    {
      id: "oban",
      label: "Oban",
      blocks: [
        { html: "<p class=\"lede\">How Oban runs jobs in one deployment of an app with 2 nodes. The queues, the limits and the workers are examples.</p>" },
        { legend: LEGEND_OBAN },
        { diagram: oban, title: "One deployment, step by step", caption: "Each node starts its own producer for each queue, and each producer has its own slots. The two nodes share one Postgres. A job row names its worker module as a string, and the node that takes the row loads that module. The cluster link carries notices only. Without it, each producer finds new rows when it polls Postgres. The job IDs are examples, and the steps shorten the time between them." },
        { file: "parts/oban-life-of-row.html" },
        { file: "parts/oban-slots.html" },
        { file: "parts/oban-footer.html" },
      ],
    },
    {
      id: "liveview",
      label: "LiveView",
      blocks: [
        { html: "<p class=\"lede\">How a Phoenix LiveView page runs, in any app. The example is a call page, <code>CallLive</code> at <code>/calls/42</code>, on a deployment with 2 nodes.</p>" },
        { legend: LEGEND_LIVEVIEW },
        { diagram: liveviewFlow, title: "How a LiveView page works", caption: "The first render runs in a normal HTTP request and returns full HTML. The JavaScript client then joins over a websocket, and a LiveView process runs the same callbacks again and stays alive. After that, every change goes the same way: a callback changes the assigns, render/1 runs, and only a diff goes back to the browser." },
        { file: "parts/liveview-logical.html" },
        { diagram: liveviewNodes, title: "One page on two nodes", caption: "Each node has its own processes and its own PubSub. The cluster link joins the PubSub of the two nodes. The first mount happens in a normal request, and the second mount happens in a process that stays. The steps shorten the time between them." },
        { file: "parts/liveview-two-mounts.html" },
        { file: "parts/liveview-life-of-tab.html" },
        { file: "parts/liveview-footer.html" },
      ],
    },
    ...CONCEPTS.map(conceptTab),
  ],
};
