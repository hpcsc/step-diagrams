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
