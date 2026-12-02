const FLOW_STEPS = (() => {
  let s = {
    page: { status: "about to load", call: "in progress", tab: "transcript", turns: null, events: 5, btn: false, link: false },
    pubsub: { sub: "no subscribers yet", hot: false },
    assigns: null,
  };
  const step = (scene, where, text, patch) => {
    s = JSON.parse(JSON.stringify(s));
    Object.assign(s, { scene, where, text, hot: [], chips: [], js: [], assignsHot: false });
    s.page.btn = false;
    s.page.link = false;
    s.pubsub.hot = false;
    patch(s);
    return s;
  };
  return [
    step("First render over HTTP", "the HTTP request process",
      "The browser asks for /calls/42 with a normal HTTP GET. The request goes through the router and the plugs of its pipeline, as every Phoenix request does.",
      s => { s.page.status = "loading"; s.hot = ["get"]; s.chips = ["c1"]; }),
    step("First render over HTTP", "the HTTP request process",
      "The router finds a live route. The on_mount hooks of its live_session run, and then mount/3 runs with connected? false. mount reads the data and puts it in the assigns.",
      s => { s.hot = ["c12", "c23"]; s.chips = ["c2", "c3"]; }),
    step("First render over HTTP", "the HTTP request process",
      "handle_params/3 runs next, with the params of the URL. Then render/1 turns the assigns into full HTML.",
      s => { s.hot = ["c34", "c45"]; s.chips = ["c4", "c5"]; }),
    step("First render over HTTP", "the browser",
      "The full HTML goes back, and the browser shows the page at once. The request process keeps nothing, so this page is not live yet: a click does nothing.",
      s => { s.hot = ["html"]; s.page.status = "HTML shown, not live yet"; s.page.turns = 12; }),
    step("Connect over a websocket", "the browser",
      "The JavaScript client loads, opens a websocket to /live, and asks to join the LiveView of this page. It sends the session and the URL with the join.",
      s => { s.hot = ["join"]; s.js = ["join"]; s.page.status = "connecting"; }),
    step("Connect over a websocket", "the LiveView process",
      "A LiveView process starts for this tab. The on_mount hooks run again, and mount/3 runs again, now with connected? true. The process stays alive, so mount subscribes to the topic call:42 now.",
      s => {
        s.hot = ["d12"]; s.chips = ["d1", "d2"];
        s.assigns = ["call: #42, in progress", "turns: 12", "tab: transcript"]; s.assignsHot = true;
        s.pubsub = { sub: "call:42 → process", hot: true };
      }),
    step("Connect over a websocket", "the LiveView process",
      "handle_params/3 and render/1 run again. The process sends the rendered page over the socket: the static parts once, and the dynamic parts. From now on, the page is live.",
      s => { s.hot = ["d23", "d34", "rendered"]; s.chips = ["d3", "d4"]; s.js = ["live"]; s.page.status = "live"; }),
    step("A message arrives", "the LiveView process",
      "Another process broadcasts a new transcript line on call:42. PubSub gives the message to this process, and handle_info/2 adds the line to the assigns.",
      s => { s.hot = ["msg", "e3"]; s.chips = ["e3"]; s.pubsub.hot = true; s.assigns[1] = "turns: 13"; s.assignsHot = true; }),
    step("A message arrives", "the LiveView process, then the browser",
      "render/1 runs again. LiveView knows which assigns changed, so it renders only the parts that use them and sends those parts: a diff. The JavaScript client patches the page.",
      s => { s.hot = ["render", "diff"]; s.chips = ["e4"]; s.js = ["patch"]; s.page.turns = 13; }),
    step("The user does something", "the browser",
      "The user clicks End call. The button has phx-click=\"end_call\", so the JavaScript client sends an event over the socket. No HTTP request happens.",
      s => { s.hot = ["evt"]; s.js = ["event"]; s.page.btn = true; }),
    step("The user does something", "the LiveView process",
      "handle_event/3 runs in the same LiveView process, with the name \"end_call\" and the params of the click. It ends the call and changes the assigns.",
      s => { s.hot = ["e1"]; s.chips = ["e1"]; s.assigns[0] = "call: #42, ended"; s.assignsHot = true; }),
    step("The user does something", "the LiveView process, then the browser",
      "render/1 and the diff run, as after the message. Only the status of the call changes on the page.",
      s => { s.hot = ["render", "diff"]; s.chips = ["e4"]; s.js = ["patch"]; s.page.call = "ended"; }),
    step("The URL changes", "the LiveView process",
      "The user clicks the Events tab, a link with patch. The JavaScript client sends the new URL over the socket, and handle_params/3 runs with the new params. No new mount runs.",
      s => { s.hot = ["patch", "e2"]; s.chips = ["e2"]; s.js = ["patchurl"]; s.page.link = true; s.assigns[2] = "tab: events"; s.assignsHot = true; }),
    step("The URL changes", "the LiveView process, then the browser",
      "render/1 and the diff run again, and the page shows the Events tab. A link with navigate instead stops this process and mounts a new LiveView over the same socket.",
      s => { s.hot = ["render", "diff"]; s.chips = ["e4"]; s.js = ["patch"]; s.page.tab = "events"; }),
  ];
})();

function toSteps(states) {
  return states.map(s => {
    const p = s.page;
    return {
      phase: s.scene, text: s.text, status: `Runs now in: ${s.where}`,
      active: [...s.hot.map(id => ARROW_ID[id] || id), ...s.chips, ...s.js.map(d => "duty-" + d), ...(p.btn ? ["btn"] : []), ...(s.assignsHot ? ["assignsPanel"] : []),
        ...(s.pubsub.hot ? ["psPanel"] : []), ...(p.link ? ["pgTabs"] : [])],
      texts: {
        pgStatus: p.status,
        pgCall: `Call 42 · ${p.call}`,
        pgTabs: p.tab === "events" ? "Transcript   [Events]" : "[Transcript]   Events",
        pgBody: p.tab === "events" ? `events: ${p.events}` : p.turns == null ? "transcript: not shown yet" : `transcript: ${p.turns} lines`,
        psSub: s.pubsub.sub,
      },
      lists: { assigns: s.assigns || [] },
    };
  });
}

const box = (id, x, y, title, sub, w = 134) => ({ id, x, y, w, title, sub });
const ARROW_ID = { e1: "e1-assigns", e2: "e2-assigns", e3: "e3-assigns" };

const request = [box("c1", 366, 80, "router + plugs", "the pipeline"), box("c2", 516, 80, "on_mount", "live_session hooks"),
  box("c3", 666, 80, "mount/3", "connected? false"), box("c4", 816, 80, "handle_params/3", "params of the URL"), box("c5", 966, 80, "render/1", "full HTML")];
const join = [box("d1", 366, 290, "on_mount", "the hooks, again"), box("d2", 516, 290, "mount/3", "connected? true"),
  box("d3", 666, 290, "handle_params/3", "params of the URL"), box("d4", 816, 290, "render/1", "static + dynamic")];
const later = [box("e1", 366, 440, "handle_event/3", "a click or a form"), box("e2", 366, 508, "handle_params/3", "a live patch")];
const arrow = (id, path) => ({ id, path });
const requestArrows = [arrow("get", "M264 104 H366"), arrow("c12", "M500 104 H516"), arrow("c23", "M650 104 H666"), arrow("c34", "M800 104 H816"),
  arrow("c45", "M950 104 H966"), arrow("html", "M1033 128 V184 H266")];
const joinArrows = [arrow("join", "M264 314 H366"), arrow("d12", "M500 314 H516"), arrow("d23", "M650 314 H666"), arrow("d34", "M800 314 H816"),
  arrow("rendered", "M883 338 V392 H266")];
const laterArrows = [arrow("evt", "M264 464 H366"), arrow("e1-assigns", "M500 464 H530"), arrow("patch", "M264 532 H366"), arrow("e2-assigns", "M500 532 H530")];
const duty = (id, y, value) => ({ id: "duty-" + id, x: 48, y, value });
const duties = [duty("join", 318, "joins the LiveView"), duty("live", 396, "shows the live page"), duty("event", 468, "sends phx-click events"),
  duty("patchurl", 536, "sends live patches"), duty("patch", 618, "patches the page with diffs")];

module.exports = {
  id: "liveview-flow",
  width: 1150,
  height: 690,
  label: "The flow of one LiveView page: mount, handle_params and render in an HTTP request process that returns full HTML, then the same callbacks in a LiveView process that stays alive, then handle_event, handle_info and handle_params, each followed by render and a diff.",
  frames: [
    { x: 20, y: 20, w: 260, h: 660, rx: 12, label: "Browser", style: "group" },
    { x: 36, y: 48, w: 228, h: 182, rx: 8, label: "Page" },
    { x: 36, y: 250, w: 228, h: 414, rx: 8, label: "LiveView JS client" },
    { x: 288, y: 48, w: 34, h: 182, rx: 6, style: "logical" },
    { x: 288, y: 250, w: 34, h: 414, rx: 6, style: "logical" },
    { x: 330, y: 20, w: 806, h: 660, rx: 12, label: "Server", style: "group" },
    { x: 350, y: 48, w: 766, h: 182, label: "HTTP request process · first render · keeps nothing" },
    { x: 350, y: 250, w: 616, h: 414, label: "LiveView process · one for each tab · stays alive" },
    { id: "assignsPanel", x: 530, y: 440, w: 200, h: 116, rx: 8, label: "assigns" },
    { id: "psPanel", x: 990, y: 440, w: 124, h: 48, rx: 8, label: "PubSub" },
  ],
  boxes: [
    { id: "btn", x: 160, y: 196, w: 90, h: 24, title: "End call", center: true },
    ...request, ...join, ...later,
    box("e3", 786, 440, "handle_info/2", "a message"),
    box("e4", 530, 590, "render/1", "changed parts only", 200),
  ],
  texts: [
    { id: "pgStatus", x: 48, y: 96, value: "" },
    { id: "pgCall", x: 48, y: 124, value: "", style: "mono" },
    { id: "pgTabs", x: 48, y: 152, value: "" },
    { id: "pgBody", x: 48, y: 182, value: "", style: "mono" },
    ...duties,
    { x: 310, y: 139, value: "HTTP", rotate: -90, anchor: "middle" },
    { x: 310, y: 457, value: "websocket", rotate: -90, anchor: "middle" },
    { x: 366, y: 428, value: "later, while the page is open" },
    { id: "psSub", x: 1052, y: 478, value: "", anchor: "middle" },
  ],
  lists: [{ id: "assigns", x: 546, y: 484, gap: 20, empty: "no process yet" }],
  arrows: [...requestArrows, ...joinArrows, ...laterArrows, arrow("msg", "M990 464 H920"), arrow("e3-assigns", "M786 464 H730"), arrow("render", "M630 556 V590"), arrow("diff", "M530 614 H266")],
  steps: toSteps(FLOW_STEPS),
};
