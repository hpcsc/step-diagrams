const VOICE_FLOW_STEPS = (() => {
  let s = {
    page: { status: "about to load", call: "in progress", turns: null, flash: "", btn: false },
    pubsub: { sub: "no topics yet", hot: false },
    assigns: null,
  };
  const step = (scene, where, text, patch) => {
    s = JSON.parse(JSON.stringify(s));
    Object.assign(s, { scene, where, text, hot: [], chips: [], js: [], assignsHot: false });
    s.page.btn = false;
    s.pubsub.hot = false;
    patch(s);
    return s;
  };
  return [
    step("First render over HTTP", "the HTTP request process",
      "The browser asks for /console/calls/42. The :browser pipeline runs fetch_current_scope, which calls Session.fetch: it reads the auth_sessions row and builds the scope.",
      s => { s.page.status = "loading"; s.hot = ["get"]; s.chips = ["c1"]; }),
    step("First render over HTTP", "the HTTP request process",
      "RateLimit.Plug counts {CallsLive.Show, :render} for this user, on this node. Then AllowedIpRanges checks the address, and the :tenant plug checks voice:tenant:read.",
      s => { s.hot = ["c12", "c23", "c34"]; s.chips = ["c2", "c3", "c4"]; }),
    step("First render over HTTP", "the HTTP request process",
      "The live_session :console hooks run in the same request. They take the scope from the conn and check the permission again, but the IP check and the rate-limit count wait for the socket. mount/3 runs with connected? false.",
      s => { s.hot = ["c4r1", "r12"]; s.chips = ["r1", "r2"]; }),
    step("First render over HTTP", "the HTTP request process",
      "handle_params/3 loads the call. It does not subscribe, because this process does not stay. render/1 turns the assigns into full HTML.",
      s => { s.hot = ["r23", "r34"]; s.chips = ["r3", "r4"]; }),
    step("First render over HTTP", "the browser",
      "The full HTML goes back, and the browser shows the page at once. The request process keeps nothing, so the page is not live yet.",
      s => { s.hot = ["html"]; s.page.status = "HTML shown, not live yet"; s.page.turns = 12; }),
    step("Connect over a websocket", "the browser",
      "app.js opens a websocket to /live and joins the LiveView of this page. If the socket does not open in 2.5 s, app.js uses long polling.",
      s => { s.hot = ["join"]; s.js = ["join"]; s.page.status = "connecting"; }),
    step("Connect over a websocket", "the LiveView process",
      "A LiveView process starts for this tab, and the four live_session hooks run for real. mount_current_scope calls Session.fetch again, require_authenticated checks the IP range at the socket address, require_permission checks voice:tenant:read, and handle_session_updates subscribes to user_session:<sid>.",
      s => { s.chips = ["a1"]; s.assigns = ["current_scope: tenant, perms"]; s.assignsHot = true; s.pubsub = { sub: "1 topic → process", hot: true }; }),
    step("Connect over a websocket", "the LiveView process",
      "RateLimit.Hook counts {CallsLive.Show, :mount}, and attaches hooks that count each event and each later change of the params. Then mount/3 runs with connected? true and sets the call ID.",
      s => { s.hot = ["a12", "a23"]; s.chips = ["a2", "a3"]; s.assigns.push("call_id: 42"); s.assignsHot = true; }),
    step("Connect over a websocket", "the LiveView process",
      "handle_params/3 sees that the socket is connected. It subscribes to call:<id> and tenant:<id>:calls, and loads the call. render/1 sends the rendered page, and the page is live.",
      s => {
        s.hot = ["a3b1", "b12", "rendered"]; s.chips = ["b1", "b2"]; s.js = ["live"]; s.page.status = "live";
        s.assigns = ["current_scope: tenant, perms", "call: #42, in progress", "turns: 12"]; s.assignsHot = true;
        s.pubsub = { sub: "3 topics → process", hot: true };
      }),
    step("A message arrives", "the LiveView process",
      "A voice agent posts a turn, and Voice broadcasts :call_turn on call:<id>. handle_info({:call_turn, turn}) adds the line to the assigns.",
      s => { s.hot = ["msg", "e3"]; s.chips = ["e3"]; s.pubsub.hot = true; s.assigns[2] = "turns: 13"; s.assignsHot = true; }),
    step("A message arrives", "the LiveView process, then the browser",
      "render/1 renders only the parts that use the changed assigns, and sends them as a diff. app.js patches the page.",
      s => { s.hot = ["render", "diff"]; s.chips = ["e4"]; s.js = ["patch"]; s.page.turns = 13; }),
    step("The user does something", "the browser",
      "The operator clicks End call. The button has phx-click=\"force_end_call\", so app.js sends an event over the socket. No HTTP request happens.",
      s => { s.hot = ["evt"]; s.js = ["event"]; s.page.btn = true; }),
    step("The user does something", "the LiveView process",
      "RateLimit.Hook counts the event in the :expensive tier, 30 a minute. Then handle_event/3 checks can_calls_manage? on its first lines, sets force_end_requested?, and starts Calls.force_end_live_call in a task with start_async/3, so the process does not wait.",
      s => { s.hot = ["e1"]; s.chips = ["e1"]; s.assigns[3] = "force_end_requested?: true"; s.assignsHot = true; }),
    step("The user does something", "the LiveView process, then the browser",
      "render/1 and the diff run at once, and the page shows the flash \"Ending the call…\". The call is not ended yet.",
      s => { s.hot = ["render", "diff"]; s.chips = ["e4"]; s.js = ["patch"]; s.page.flash = "Ending the call…"; s.page.call = "ending"; }),
    step("The user does something", "the LiveView process",
      "When the task returns, handle_async/3 runs in the same process. Later, Voice finalises the call and broadcasts :call_ended on call:<id>, and handle_info/2 marks the call as ended.",
      s => { s.hot = ["task", "e2", "msg", "e3"]; s.chips = ["e2", "e3"]; s.pubsub.hot = true; s.assigns[1] = "call: #42, ended"; s.assignsHot = true; }),
    step("The user does something", "the LiveView process, then the browser",
      "render/1 and the diff run again, and the page shows the call as ended.",
      s => { s.hot = ["render", "diff"]; s.chips = ["e4"]; s.js = ["patch"]; s.page.flash = ""; s.page.call = "ended"; }),
    step("The session changes", "the LiveView process",
      "Later, a request of the same user refreshes the session on any node, and session_refreshed arrives on user_session:<sid>. The hook from handle_session_updates catches it before handle_info/2, checks the IP range again, and puts the new scope in the assigns. A new tenant or new permissions send the page to its landing page instead.",
      s => { s.hot = ["msg", "e3"]; s.chips = ["e3"]; s.pubsub.hot = true; s.assigns[0] = "current_scope: refreshed"; s.assignsHot = true; }),
  ];
})();
