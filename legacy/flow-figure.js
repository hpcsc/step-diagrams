module.exports = function flowFigure(variant = "general") {
  const voice = variant === "voice";
  const P = voice ? "vflow" : "flow";
  const chip = (id, x, y, title, sub, w = 124) => `
            <g class="chip" data-chip="${id}"><rect x="${x}" y="${y}" width="${w}" height="48" rx="7" class="chipbox"/>
              <text x="${x + 10}" y="${y + 20}" class="chip-t">${title}</text><text x="${x + 10}" y="${y + 37}" class="chip-s">${sub}</text></g>`;
  const arrow = (id, d) => `
            <g class="arrow" data-arrow="${id}"><path d="${d}" class="edge" marker-end="url(#${P}-ah)"/><g class="dotg"></g></g>`;
  const duty = (id, y, text) => `<text x="48" y="${y}" class="duty" data-duty="${id}">${text}</text>`;

  const requestRow = voice ? `
            ${chip("c1", 366, 76, "fetch_current_scope", "plug · Session.fetch", 158)}
            ${chip("c2", 538, 76, "RateLimit.Plug", "counts {view, :render}", 158)}
            ${chip("c3", 710, 76, "AllowedIpRanges", "plug · the IP range", 158)}
            ${chip("c4", 882, 76, ":tenant", "plug · voice:tenant:read", 158)}
            ${chip("r1", 882, 148, "on_mount hooks", "scope, IP, permission", 158)}
            ${chip("r2", 710, 148, "mount/3", "connected? false", 158)}
            ${chip("r3", 538, 148, "handle_params/3", "loads the call", 158)}
            ${chip("r4", 366, 148, "render/1", "full HTML", 158)}` : `
            ${chip("c1", 366, 80, "router + plugs", "the pipeline")}
            ${chip("c2", 506, 80, "on_mount", "live_session hooks")}
            ${chip("c3", 646, 80, "mount/3", "connected? false")}
            ${chip("c4", 786, 80, "handle_params/3", "params of the URL")}
            ${chip("c5", 926, 80, "render/1", "full HTML")}`;

  const requestArrows = voice ? `
            ${arrow("get", "M264 100 H366")}
            ${arrow("c12", "M524 100 H538")}
            ${arrow("c23", "M696 100 H710")}
            ${arrow("c34", "M868 100 H882")}
            ${arrow("c4r1", "M961 124 V148")}
            ${arrow("r12", "M882 172 H868")}
            ${arrow("r23", "M710 172 H696")}
            ${arrow("r34", "M538 172 H524")}
            ${arrow("html", "M366 172 H266")}` : `
            ${arrow("get", "M264 104 H366")}
            ${arrow("c12", "M490 104 H506")}
            ${arrow("c23", "M630 104 H646")}
            ${arrow("c34", "M770 104 H786")}
            ${arrow("c45", "M910 104 H926")}
            ${arrow("html", "M988 128 V184 H266")}`;

  const joinRow = voice ? `
            ${chip("a1", 366, 290, "on_mount hooks", "scope, IP, permission", 172)}
            ${chip("a2", 552, 290, "RateLimit.Hook", "counts {view, :mount}", 172)}
            ${chip("a3", 738, 290, "mount/3", "connected? true", 172)}
            ${chip("b1", 738, 352, "handle_params/3", "subscribes, loads", 172)}
            ${chip("b2", 552, 352, "render/1", "static + dynamic", 172)}` : `
            ${chip("d1", 366, 290, "on_mount", "the hooks, again")}
            ${chip("d2", 506, 290, "mount/3", "connected? true")}
            ${chip("d3", 646, 290, "handle_params/3", "params of the URL")}
            ${chip("d4", 786, 290, "render/1", "static + dynamic")}`;

  const joinArrows = voice ? `
            ${arrow("join", "M264 314 H366")}
            ${arrow("a12", "M538 314 H552")}
            ${arrow("a23", "M724 314 H738")}
            ${arrow("a3b1", "M824 338 V352")}
            ${arrow("b12", "M738 376 H724")}
            ${arrow("rendered", "M552 376 H266")}` : `
            ${arrow("join", "M264 314 H366")}
            ${arrow("d12", "M490 314 H506")}
            ${arrow("d23", "M630 314 H646")}
            ${arrow("d34", "M770 314 H786")}
            ${arrow("rendered", "M848 338 V392 H266")}`;

  const laterChips = voice ? `
            ${chip("e1", 366, 440, "handle_event/3", "after RateLimit.Hook")}
            ${chip("e2", 366, 508, "handle_async/3", "a task returns")}` : `
            ${chip("e1", 366, 440, "handle_event/3", "a click or a form")}
            ${chip("e2", 366, 508, "handle_params/3", "a live patch")}`;

  const laterArrows = voice ? `
            ${arrow("evt", "M264 464 H366")}
            ${arrow("e1", "M490 464 H530")}
            ${arrow("task", "M428 488 V508")}
            ${arrow("e2", "M490 532 H530")}` : `
            ${arrow("evt", "M264 464 H366")}
            ${arrow("e1", "M490 464 H530")}
            ${arrow("patch", "M264 532 H366")}
            ${arrow("e2", "M490 532 H530")}`;

  const duties = voice ? `
            ${duty("join", 318, "joins the LiveView")}
            ${duty("live", 380, "shows the live page")}
            ${duty("event", 468, "sends phx-click events")}
            ${duty("patch", 618, "patches the page with diffs")}` : `
            ${duty("join", 318, "joins the LiveView")}
            ${duty("live", 396, "shows the live page")}
            ${duty("event", 468, "sends phx-click events")}
            ${duty("patchurl", 536, "sends live patches")}
            ${duty("patch", 618, "patches the page with diffs")}`;

  const pageMiddle = voice
    ? `<text x="48" y="152" class="t-small" data-k="pg-flash"></text>`
    : `<text x="48" y="152" class="ptab" data-k="pg-tab-t">Transcript</text>
            <text x="132" y="152" class="ptab" data-k="pg-tab-e">Events</text>`;

  const label = voice
    ? "The flow of one LiveView page in Voice. The first render runs the plugs, the live_session hooks, mount, handle_params and render in an HTTP request process. The JavaScript client then joins over a websocket, and a LiveView process runs the hooks, RateLimit.Hook, mount, handle_params and render. Later, handle_event, handle_async and handle_info change the assigns, and render sends a diff."
    : "The flow of one LiveView page. The first render runs mount, handle_params and render in an HTTP request process and returns full HTML. The JavaScript client then joins over a websocket, and a LiveView process runs mount, handle_params and render again. Later, handle_event, handle_info and handle_params change the assigns, and render sends a diff back to the browser.";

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
          <svg class="d" viewBox="0 0 1100 690" role="img" aria-label="${label}">
            <defs>
              <marker id="${P}-ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="head"/></marker>
              <marker id="${P}-ahh" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="head-hot"/></marker>
            </defs>

            <rect x="20" y="20" width="260" height="660" rx="12" class="frame"/>
            <text x="36" y="40" class="t-label">Browser</text>
            <rect x="36" y="48" width="228" height="182" rx="8" class="phys"/>
            <text x="48" y="72" class="t-label" style="font-size:12px">Page</text>
            <text x="48" y="96" class="t-small" data-k="pg-status"></text>
            <text x="48" y="124" class="t-mono" data-k="pg-call"></text>
            ${pageMiddle}
            <text x="48" y="182" class="t-mono" data-k="pg-body"></text>
            <g class="btn" data-k="pg-btn"><rect x="160" y="196" width="90" height="24" rx="5"/><text x="205" y="212" text-anchor="middle">End call</text></g>

            <rect x="36" y="250" width="228" height="414" rx="8" class="phys"/>
            <text x="48" y="274" class="t-label" style="font-size:12px">${voice ? "app.js · LiveView client" : "LiveView JS client"}</text>
            ${duties}

            <rect x="288" y="48" width="34" height="182" rx="6" class="logi"/>
            <text transform="translate(310 139) rotate(-90)" text-anchor="middle" class="t-small">HTTP</text>
            <rect x="288" y="250" width="34" height="414" rx="6" class="logi"/>
            <text transform="translate(310 457) rotate(-90)" text-anchor="middle" class="t-small">websocket</text>

            <rect x="330" y="20" width="750" height="660" rx="12" class="frame"/>
            <text x="346" y="40" class="t-label">${voice ? "Server · one Voice node" : "Server"}</text>

            <rect x="350" y="48" width="714" height="182" rx="10" class="phys"/>
            <text x="366" y="${voice ? 66 : 70}" class="t-label" style="font-size:12px">HTTP request process · first render · keeps nothing</text>
            ${requestRow}

            <rect x="350" y="250" width="570" height="414" rx="10" class="phys"/>
            <text x="366" y="272" class="t-label" style="font-size:12px">LiveView process · one for each tab · stays alive</text>
            ${joinRow}
            <text x="366" y="428" class="t-small">later, while the page is open</text>
            ${laterChips}
            ${chip("e3", 786, 440, "handle_info/2", "a message")}
            <rect x="530" y="440" width="200" height="116" rx="8" class="phys" data-k="assignsbox"/>
            <text x="546" y="460" class="t-label" style="font-size:12px">assigns</text>
            <g data-k="assigns"></g>
            ${chip("e4", 530, 590, "render/1", "changed parts only", 200)}

            <rect x="940" y="440" width="124" height="48" rx="8" class="phys" data-k="psbox"/>
            <text x="1002" y="460" text-anchor="middle" class="t-label" style="font-size:12px">PubSub</text>
            <text x="1002" y="478" text-anchor="middle" class="t-small" data-k="ps-sub"></text>
            ${requestArrows}
            ${joinArrows}
            ${laterArrows}
            ${arrow("msg", "M940 464 H910")}
            ${arrow("e3", "M786 464 H730")}
            ${arrow("render", "M630 556 V590")}
            ${arrow("diff", "M530 614 H266")}
          </svg>
        </div>
      </div>`;
};
