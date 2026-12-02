const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");
const { build, check } = require("../src/build");
const { pathPoints, pathMiddle } = require("../src/geometry");
const { stepStates, partState } = require("../src/steps");
const { stepSvg, animatedSvg, wrap } = require("../src/svg");
const { svgToPng, svgsToPngs, findChrome } = require("../src/png");
const { pngsToGif, findFfmpeg } = require("../src/gif");

const examples = path.join(__dirname, "..", "examples");
const cli = path.join(__dirname, "..", "cli.js");
const hello = path.join(examples, "hello", "diagram.json");
const run = (...args) => execFileSync(process.execPath, [cli, ...args], { stdio: "pipe" }).toString();
const warnings = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" }).stderr;
const tempFolder = () => fs.mkdtempSync(path.join(os.tmpdir(), "step-diagrams-"));
const missing = find => {
  try {
    find();
    return false;
  } catch (e) {
    return e.message;
  }
};
const noChrome = missing(findChrome);
const noChromeOrFfmpeg = noChrome || missing(findFfmpeg);
const pngSize = png => ({ width: png.readUInt32BE(16), height: png.readUInt32BE(20) });

const schema = require("../docs/schema.json");

function schemaErrors(value) {
  const resolve = ref => ref.slice(2).split("/").reduce((node, key) => node[key], schema);
  const typeOf = v => (Array.isArray(v) ? "array" : v === null ? "null" : typeof v);
  const check = (s, v, at) => {
    if (s.$ref) return check(resolve(s.$ref), v, at);
    const errors = [];
    if (s.anyOf) {
      const results = s.anyOf.map(option => check(option, v, at));
      if (results.every(r => r.length)) errors.push(...results.sort((a, b) => a.length - b.length)[0]);
    }
    if (s.enum && !s.enum.includes(v)) errors.push(`${at} is ${JSON.stringify(v)}, not one of ${s.enum.join(", ")}`);
    if (s.type && typeOf(v) !== s.type) return [...errors, `${at} is ${typeOf(v)}, not ${s.type}`];
    if (s.minLength !== undefined && v.length < s.minLength) errors.push(`${at} is shorter than ${s.minLength}`);
    if (s.pattern && !new RegExp(s.pattern).test(v)) errors.push(`${at} does not match ${s.pattern}`);
    if (s.minimum !== undefined && v < s.minimum) errors.push(`${at} is below ${s.minimum}`);
    if (s.exclusiveMinimum !== undefined && !(v > s.exclusiveMinimum)) errors.push(`${at} is not above ${s.exclusiveMinimum}`);
    if (typeOf(v) === "object") {
      for (const key of s.required || []) if (!(key in v)) errors.push(`${at} has no ${key}`);
      for (const [key, item] of Object.entries(v)) {
        if (s.properties && key in s.properties) errors.push(...check(s.properties[key], item, `${at}.${key}`));
        else if (s.additionalProperties === false) errors.push(`${at} has the unknown field ${key}`);
        else if (typeof s.additionalProperties === "object") errors.push(...check(s.additionalProperties, item, `${at}.${key}`));
      }
    }
    if (typeOf(v) === "array") {
      if (s.minItems !== undefined && v.length < s.minItems) errors.push(`${at} has fewer than ${s.minItems} items`);
      const prefix = s.prefixItems || [];
      v.forEach((item, i) => {
        if (i < prefix.length) errors.push(...check(prefix[i], item, `${at}[${i}]`));
        else if (s.items === false) errors.push(`${at} has more than ${prefix.length} items`);
        else if (s.items) errors.push(...check(s.items, item, `${at}[${i}]`));
      });
    }
    return errors;
  };
  return check(schema, JSON.parse(JSON.stringify(value)), "$");
}

function gifDelays(gif) {
  const colorTable = packed => (packed & 0x80 ? 3 * 2 ** ((packed & 7) + 1) : 0);
  const delays = [];
  let i = 13 + colorTable(gif[10]);
  const skipSubBlocks = () => {
    while (gif[i]) i += gif[i] + 1;
    i += 1;
  };
  while (gif[i] !== 0x3b) {
    if (gif[i] === 0x21) {
      if (gif[i + 1] === 0xf9) delays.push(gif.readUInt16LE(i + 4));
      i += 2;
    } else {
      i += 10 + colorTable(gif[i + 9]) + 1;
    }
    skipSubBlocks();
  }
  return delays;
}
const withTable = () => {
  const d = small();
  d.height = 220;
  d.tables = [{ id: "jobs", x: 20, y: 140, columns: [{ title: "ID", width: 60, style: "mono" }, { title: "STATE", width: 120 }] }];
  d.steps[0].tables = { jobs: [["101", { text: "running", style: "active" }]] };
  d.steps.push({ text: "Nothing changes in the table." });
  return d;
};

const small = () => ({
  id: "small",
  width: 400,
  height: 120,
  label: "Two boxes and one arrow.",
  boxes: [
    { id: "a", x: 20, y: 40, w: 120, title: "A" },
    { id: "b", x: 260, y: 40, w: 120, title: "B" },
  ],
  arrows: [{ id: "ab", path: "M140 64 H260" }],
  steps: [{ phase: "One", text: "A sends to B.", active: ["ab", "a"] }],
});

const withMeaning = () => {
  const d = small();
  d.boxes[1].tone = "red";
  Object.assign(d.arrows[0], { color: "slate", thick: true, number: "1", numberAt: [200, 84] });
  d.brackets = [{ x: 80, y: 30, w: 240, side: "up", label: "SIP trunk", sub: "SIP + RTP" }];
  return d;
};

test("examples", async t => {
  for (const file of ["hello/diagram.json", "job-lifecycle/diagram.json", "levels/diagram.json", "elixir-phoenix-runtime/page.js"]) {
    await t.test(`${file} has no problems and builds`, () => {
      const input = require(path.join(examples, file));
      assert.deepStrictEqual(check(input, { dir: path.dirname(path.join(examples, file)) }), []);
      const html = build(input, { dir: path.dirname(path.join(examples, file)) });
      assert.match(html, /^<!doctype html>/);
      assert.match(html, /function mountDiagram/);
    });
  }
});

test("build", async t => {
  await t.test("a part with a badge in any step gets a place for the badge on the page", () => {
    const d = small();
    d.steps[0].badges = { b: "crash" };
    assert.match(build(d), /<g data-badge="b" data-forward="378 42" data-backward="378 42"><\/g>/);
  });

  await t.test("each arrow on the page knows its middle, for a message with reduced motion", () => {
    assert.match(build(small()), /data-arrow data-middle="200 64"/);
  });

  await t.test("a diagram on its own becomes a page with one player", () => {
    const html = build(small());
    assert.strictEqual((html.match(/class="diagram-player"/g) || []).length, 1);
    assert.match(html, /<script type="application\/json">\[\{"phase":"One"/);
  });

  await t.test("a fragment leaves out the document tags", () => {
    const html = build(small(), { fragment: true });
    assert.doesNotMatch(html, /<!doctype html>|<body>/);
    assert.match(html, /^<title>/);
  });

  await t.test("a step text with a closing script tag cannot end the JSON early", () => {
    const d = small();
    d.steps[0].text = "</script><b>x</b>";
    assert.doesNotMatch(build(d), /"<\/script>/);
  });

  await t.test("a legend draws a line, a tone and a bracket next to the swatches", () => {
    const legend = [["active", "A part of a step"], { line: "slate", thick: true, text: "A call" }, { line: "ink", dashed: true, text: "A signal" }, { box: "red", text: "A partner" }, { bracket: true, text: "A trunk" }];
    const html = build({ title: "Legend", blocks: [{ legend }] });
    assert.match(html, /<span class="swatch active"><\/span>A part of a step/);
    assert.match(html, /<g class="arrow c-slate thick"><path d="M2 9 H32" class="edge"\/><\/g><\/svg>A call/);
    assert.match(html, /<g class="arrow"><path d="M2 9 H32" class="edge dashed"\/><\/g><\/svg>A signal/);
    assert.match(html, /<g class="box tone-red"><rect x="1" y="2" width="32" height="14" rx="3" class="shape"\/><\/g><\/svg>A partner/);
    assert.match(html, /<g class="bracket"><path d="M2 16 V5 H32 V16"\/><\/g><\/svg>A trunk/);
  });
});

test("a page that names its diagram files", async t => {
  const page = () => ({ title: "Requests", blocks: [{ diagram: "diagram.json", title: "One request" }] });
  const dir = path.dirname(hello);

  await t.test("loads each file relative to the folder of the page", () => {
    assert.deepStrictEqual(check(page(), { dir }), []);
    assert.match(build(page(), { dir }), /<div class="diagram-player" id="d-hello"/);
  });

  await t.test("reports a file that does not exist", () => {
    const missing = { title: "Requests", blocks: [{ diagram: "nope.json" }] };
    assert.throws(() => check(missing, { dir }), /a block names the diagram file "nope.json", which is not in /);
  });

  await t.test("works as a JSON page on the command line", () => {
    const folder = tempFolder();
    fs.copyFileSync(hello, path.join(folder, "diagram.json"));
    fs.writeFileSync(path.join(folder, "page.json"), JSON.stringify(page()));
    run("svg", path.join(folder, "page.json"), "--all", "-o", path.join(folder, "out"));
    assert.strictEqual(fs.readdirSync(path.join(folder, "out")).length, 4);
  });
});

test("the JSON Schema", async t => {
  await t.test("fits the hello example", () => {
    assert.deepStrictEqual(schemaErrors(require(hello)), []);
  });

  await t.test("fits the levels example", () => {
    assert.deepStrictEqual(schemaErrors(require(path.join(examples, "levels", "diagram.json"))), []);
  });

  await t.test("fits the job lifecycle example", () => {
    assert.deepStrictEqual(schemaErrors(require(path.join(examples, "job-lifecycle", "diagram.json"))), []);
  });

  await t.test("fits the page of the runtime example, with all its diagrams", () => {
    assert.deepStrictEqual(schemaErrors(require(path.join(examples, "elixir-phoenix-runtime", "page.js"))), []);
  });

  await t.test("fits a page that names its diagram files", () => {
    assert.deepStrictEqual(schemaErrors({ title: "Requests", tabs: [{ id: "one", label: "One", blocks: [{ diagram: "diagram.json" }] }] }), []);
  });

  await t.test("finds a misspelled field", () => {
    const d = small();
    d.boxes[0].tittle = "A";
    assert.ok(schemaErrors(d).includes("$.boxes[0] has the unknown field tittle"));
  });

  await t.test("refuses a curve in an arrow path", () => {
    const d = small();
    d.arrows[0].path = "M140 64 C200 0 200 0 260 64";
    assert.ok(schemaErrors(d).some(e => e.startsWith("$.arrows[0].path does not match")));
  });

  await t.test("fits a diagram with a colour, a weight, a tone, a number and a bracket", () => {
    assert.deepStrictEqual(schemaErrors(withMeaning()), []);
  });

  await t.test("refuses a colour that does not exist", () => {
    const d = withMeaning();
    d.arrows[0].color = "pink";
    assert.ok(schemaErrors(d).some(e => e.startsWith('$.arrows[0].color is "pink", not one of')));
  });

  await t.test("fits a legend with swatches, lines, tones and brackets", () => {
    const legend = [["active", "a"], { line: "slate", thick: true, dashed: true, text: "b" }, { box: "red", text: "c" }, { bracket: true, text: "d" }];
    assert.deepStrictEqual(schemaErrors({ title: "Legend", blocks: [{ legend }] }), []);
  });
});

test("levels", async t => {
  const withLevel = () => {
    const d = small();
    d.boxes[1].opens = { ...small(), id: "closer", title: "Inside B" };
    return d;
  };

  await t.test("a page shows the root and hides each closer diagram, and the part that opens one is a button", () => {
    const html = build(withLevel());
    assert.match(html, /<div class="levels" data-levels>\n  <nav class="crumbs" aria-label="Levels" data-crumbs><\/nav>/);
    assert.match(html, /id="d-small" data-diagram data-title="small">/);
    assert.match(html, /id="d-closer" data-diagram data-title="Inside B" hidden>/);
    assert.match(html, /<g class="box opens" data-id="b" data-opens="d-closer" tabindex="0" role="button" aria-label="Open the closer diagram: Inside B">/);
  });

  await t.test("still images have no mark and no button", () => {
    assert.doesNotMatch(stepSvg(withLevel(), 1), /data-opens|<g class="open-mark"/);
  });

  await t.test("every level is a diagram for the check and for images", () => {
    const d = withLevel();
    d.boxes[1].opens.steps[0].text = "";
    assert.deepStrictEqual(check(d), ["closer: step 1 has no text"]);
  });

  await t.test("a diagram that opens itself through another level is refused", () => {
    const folder = tempFolder();
    const file = (name, opens) => fs.writeFileSync(path.join(folder, name), JSON.stringify({ ...small(), id: name, boxes: [{ ...small().boxes[0], opens }, small().boxes[1]] }));
    file("a.json", "b.json");
    file("b.json", "a.json");
    assert.throws(() => check(require(path.join(folder, "a.json")), { dir: folder }), /the diagram "a.json" opens itself: a.json > b.json > a.json/);
  });

  await t.test("an image command warns that images do not connect the levels", () => {
    const out = tempFolder();
    const levels = path.join(examples, "levels", "diagram.json");
    assert.match(warnings("svg", levels, "--animated", "-o", out), /warning: the diagram "system" opens other diagrams: hello, oban, job-lifecycle\. svg writes each one as separate files/);
    assert.strictEqual(warnings("svg", levels, "--animated", "--diagram", "oban", "-o", out), "");
    assert.strictEqual(warnings("build", levels, "-o", path.join(out, "page.html")), "");
  });

  await t.test("svg --all writes the steps of every level, from files relative to the diagram", () => {
    const out = tempFolder();
    run("svg", path.join(examples, "levels", "diagram.json"), "--all", "-o", out);
    const diagrams = new Set(fs.readdirSync(out).map(name => name.replace(/-\d+\.svg$/, "")));
    assert.deepStrictEqual([...diagrams].sort(), ["hello", "job-lifecycle", "oban", "system"]);
  });
});

test("check", async t => {
  await t.test("a small diagram has no problems", () => {
    assert.deepStrictEqual(check(small()), []);
  });

  await t.test("a step that names an unknown element is reported", () => {
    const d = small();
    d.steps[0].active.push("nope");
    assert.deepStrictEqual(check(d), ['small: step 1: active names "nope", which is not an element']);
  });

  await t.test("a table with too many cells, a cell too long for its column, and an unknown table are reported", () => {
    const d = withTable();
    d.steps[1].tables = { jobs: [["101", "a state that is much too long", "x"]], nope: [] };
    assert.deepStrictEqual(check(d), [
      'small: step 2: a row of the table "jobs" has 3 cells, and the table has 2 columns',
      'small: step 2: tables names "nope", which is not a table',
      'small: table jobs: the cell "a state that is much too long" is too long for the column "STATE"',
    ]);
  });

  await t.test("a badge of the wrong kind for its part is reported", () => {
    const d = small();
    d.steps[0].badges = { ab: "crash", a: "lost", nope: "crash", b: "late" };
    assert.deepStrictEqual(check(d), [
      'small: step 1: badges gives "crash" to the arrow "ab": use crash on a box or a frame',
      'small: step 1: badges gives "lost" to "a": use lost on an arrow',
      'small: step 1: badges names "nope", which is not a box, a frame or an arrow',
      'small: step 1: badges gives "late" to "b": use crash or lost',
    ]);
  });

  await t.test("a callout outside the drawing is reported", () => {
    const d = small();
    d.callouts = [{ id: "note", x: 300, y: 80, w: 120, text: "A long note that needs a few lines of text.", to: [500, 10] }];
    assert.deepStrictEqual(check(d), ["small: callout note is outside the drawing", "small: callout note points outside the drawing"]);
  });

  await t.test("a message on an arrow that is not active is reported", () => {
    const d = small();
    d.steps[0].active = ["a"];
    d.steps[0].messages = { ab: "GET /", a: "x" };
    assert.deepStrictEqual(check(d), [
      'small: step 1: messages names the arrow "ab", which is not active in this step',
      'small: step 1: messages names "a", which is not an arrow',
    ]);
  });

  await t.test("a message that covers a text in a still image is reported", () => {
    const d = small();
    d.texts = [{ x: 180, y: 60, value: "label" }];
    d.steps[0].messages = { ab: "GET /" };
    assert.deepStrictEqual(check(d), ['small: step 1: the message "GET /" on the arrow "ab" covers the text "label" in a still image']);
  });

  await t.test("an id that two elements share is reported", () => {
    const d = small();
    d.arrows[0].id = "a";
    assert.ok(check(d).includes('small: the id "a" is used twice'));
  });

  await t.test("an arrow that crosses a box is reported", () => {
    const d = small();
    d.boxes.push({ id: "c", x: 180, y: 50, w: 40, h: 30, title: "C" });
    assert.ok(check(d).includes("small: arrow ab crosses box c"));
  });

  await t.test("a title that is too long for its box is reported", () => {
    const d = small();
    d.boxes[0].title = "a title that is much too long";
    assert.ok(check(d).some(p => p.includes('the title "a title that is much too long" is too long')));
  });

  await t.test("a title that fits a box but not a circle of the same size is reported", () => {
    const d = small();
    Object.assign(d.boxes[1], { title: "a longer name", shape: "circle" });
    assert.ok(check(d).includes('small: box b: the title "a longer name" is too long for its width'));
  });

  await t.test("a cylinder too low for its second line is reported", () => {
    const d = small();
    Object.assign(d.boxes[1], { shape: "cylinder", sub: "rows" });
    assert.ok(check(d).includes("small: box b: a cylinder with a second line needs a height of at least 64"));
  });

  await t.test("a box outside the drawing is reported", () => {
    const d = small();
    d.boxes[1].x = 350;
    assert.ok(check(d).includes("small: box b is outside the drawing"));
  });

  await t.test("a diagram with a colour, a tone, a number and a bracket has no problems", () => {
    assert.deepStrictEqual(check(withMeaning()), []);
  });

  await t.test("a colour or a tone that does not exist is reported", () => {
    const d = withMeaning();
    d.arrows[0].color = "pink";
    d.boxes[1].tone = "blue";
    d.brackets[0].color = "gold";
    const colors = "slate, red, green, amber, violet, grey";
    assert.deepStrictEqual(check(d), [
      `small: arrow ab: the color "pink" does not exist: use ${colors}`,
      `small: box b: the tone "blue" does not exist: use ${colors}`,
      `small: bracket SIP trunk: the color "gold" does not exist: use ${colors}`,
    ]);
  });

  await t.test("a bracket with both w and h, or with a side that does not fit, is reported", () => {
    const d = small();
    d.brackets = [{ x: 80, y: 30, w: 240, h: 20, side: "up", label: "both" }, { id: "side", x: 150, y: 40, h: 48, side: "up", label: "wrong side" }];
    assert.deepStrictEqual(check(d), [
      "small: bracket both needs either w or h",
      'small: bracket side has the side "up": a bracket with h takes left or right',
    ]);
  });

  await t.test("a bracket outside the drawing is reported", () => {
    const d = withMeaning();
    d.brackets[0].w = 400;
    assert.ok(check(d).includes("small: bracket SIP trunk is outside the drawing"));
  });

  await t.test("a message that covers the number of its own arrow is reported", () => {
    const d = withMeaning();
    delete d.arrows[0].numberAt;
    d.steps[0].messages = { ab: "GET /" };
    assert.deepStrictEqual(check(d), ['small: step 1: the message "GET /" on the arrow "ab" covers the number "1" of the arrow "ab" in a still image']);
  });

  await t.test("an arrow that crosses the label of a bracket is reported", () => {
    const d = withMeaning();
    d.arrows.push({ id: "up", path: "M200 88 V5 H10" });
    assert.ok(check(d).includes('small: arrow up crosses the bracket label "SIP trunk"'));
  });
});

test("pathMiddle", async t => {
  await t.test("finds the middle of a straight path", () => {
    assert.deepStrictEqual(pathMiddle("M140 64 H260"), [200, 64]);
  });

  await t.test("finds the middle of a path with a corner, on the right segment", () => {
    assert.deepStrictEqual(pathMiddle("M0 0 H30 V10"), [20, 0]);
  });
});

test("pathPoints", async t => {
  await t.test("reads M, H, V and L commands", () => {
    assert.deepStrictEqual(pathPoints("M10 20 H50 V60 L70 80"), [[10, 20], [50, 20], [50, 60], [70, 80]]);
  });

  await t.test("refuses a curve", () => {
    assert.throws(() => pathPoints("M0 0 C10 10 20 20 30 30"), /not supported/);
  });
});

test("stepStates", async t => {
  const steps = [
    { text: "one", active: ["a"], texts: { s: "1" }, failed: ["b"] },
    { text: "two", active: ["ab<"] },
    { text: "three", failed: [] },
  ];

  await t.test("a step keeps the texts and the failed parts of the step before it", () => {
    const second = stepStates(steps)[1];
    assert.deepStrictEqual(second.texts, { s: "1" });
    assert.deepStrictEqual(second.failed, ["b"]);
  });

  await t.test("an empty list clears the failed parts", () => {
    assert.deepStrictEqual(stepStates(steps)[2].failed, []);
  });

  await t.test("an id that ends with < runs the arrow backwards", () => {
    assert.deepStrictEqual(stepStates(steps)[1].active, [{ id: "ab", reverse: true }]);
  });

  await t.test("an optional part is hidden when the step does not make it active", () => {
    const [first] = stepStates(steps);
    assert.strictEqual(partState(first, "x", true).hidden, true);
    assert.strictEqual(partState(first, "a", true).hidden, false);
  });
});

test("stepSvg", async t => {
  await t.test("draws the state of the step, with no page script and no CSS variables", () => {
    const svg = stepSvg(small(), 1);
    assert.match(svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    assert.match(svg, /<g class="box active"><rect x="20"/);
    assert.match(svg, /<g class="arrow active"><path d="M140 64 H260" class="edge" marker-end="url\(#d-small-head\)"\/>/);
    assert.doesNotMatch(svg, /data-|var\(--/);
  });

  await t.test("a step sets the text of a slot, and a hidden part is left out", () => {
    const d = small();
    Object.assign(d.boxes[1], { sub: "waits", subId: "b-sub" });
    d.steps.push({ text: "B works.", texts: { "b-sub": "works" }, hidden: ["a", "ab"] });
    const svg = stepSvg(d, 2);
    assert.match(svg, />works</);
    assert.doesNotMatch(svg, />A<|M140 64 H260/);
  });

  await t.test("an arrow that the step runs backwards has its head at the start", () => {
    const d = small();
    d.steps[0].active = ["ab<"];
    assert.match(stepSvg(d, 1), /<path d="M140 64 H260" class="edge" marker-start="url\(#d-small-head\)"\/>/);
  });

  await t.test("draws an arrow in its colour and weight, with a head of the same colour", () => {
    const svg = stepSvg(withMeaning(), 1);
    assert.match(svg, /<g class="arrow c-slate thick active"><path d="M140 64 H260" class="edge" marker-end="url\(#d-small-head-slate\)"\/>/);
    assert.match(svg, /<marker id="d-small-head-slate"[^>]*><path d="M0 0 L10 5 L0 10 z" class="m-slate"\/><\/marker>/);
    assert.match(svg, /\.diagram \.arrow\.c-slate \.edge \{ stroke: #2e6f8e; \}/);
  });

  await t.test("the dark theme draws a named colour in its dark value", () => {
    assert.match(stepSvg(withMeaning(), 1, { theme: "dark" }), /\.diagram \.arrow\.c-slate \.edge \{ stroke: #6fb3d4; \}/);
  });

  await t.test("draws the number of an arrow at numberAt, or at the middle of the arrow", () => {
    assert.match(stepSvg(withMeaning(), 1), /<g class="number"><circle cx="200" cy="84" r="10"\/><text x="200" y="88" text-anchor="middle">1<\/text><\/g>/);
    const d = withMeaning();
    delete d.arrows[0].numberAt;
    assert.match(stepSvg(d, 1), /<g class="number"><circle cx="200" cy="64" r="10"\/>/);
  });

  await t.test("draws a box in its tone", () => {
    assert.match(stepSvg(withMeaning(), 1), /<g class="box tone-red"><rect x="260"/);
  });

  await t.test("draws a bracket with its label and its second line above it", () => {
    assert.match(stepSvg(withMeaning(), 1), /<g class="bracket"><path d="M80 38 V30 H320 V38"\/><text x="200" y="9" class="bracket-label" text-anchor="middle">SIP trunk<\/text><text x="200" y="24" class="bracket-sub" text-anchor="middle">SIP \+ RTP<\/text><\/g>/);
  });

  await t.test("draws a bracket at the side with its label next to its middle", () => {
    const d = small();
    d.brackets = [{ x: 150, y: 40, h: 48, side: "right", label: "link" }];
    assert.match(stepSvg(d, 1), /<g class="bracket"><path d="M142 40 H150 V88 H142"\/><text x="156" y="68" class="bracket-label" text-anchor="start">link<\/text><\/g>/);
  });

  await t.test("draws the label of a message at the middle of its arrow", () => {
    const d = small();
    d.steps[0].messages = { ab: "GET /" };
    assert.match(stepSvg(d, 1), /<g class="message"><rect x="179" y="56" width="42" height="16" rx="8"\/><text x="200" y="67.5" text-anchor="middle">GET \/<\/text><\/g>/);
  });

  await t.test("draws the rows of a table under its column titles, also in a later step", () => {
    const svg = stepSvg(withTable(), 2);
    assert.match(svg, /<text x="20" y="140" class="t-head">ID<\/text><text x="80" y="140" class="t-head">STATE<\/text>/);
    assert.match(svg, /<text x="20" y="168" class="t-mono">101<\/text><text x="80" y="168" class="t-list t-active">running<\/text>/);
  });

  await t.test("draws a crash mark at the corner of a box, and a lost mark near the arriving end of an arrow", () => {
    const d = small();
    d.steps[0].badges = { b: "crash", ab: "lost" };
    const svg = stepSvg(d, 1);
    assert.match(svg, /<g class="badge crash"><circle cx="378" cy="42" r="10"\/>/);
    assert.match(svg, /<g class="badge lost"><circle cx="244" cy="64" r="9"\/>/);
  });

  await t.test("puts the lost mark at the start of an arrow that the step runs backwards", () => {
    const d = small();
    Object.assign(d.steps[0], { active: ["ab<"], badges: { ab: "lost" } });
    assert.match(stepSvg(d, 1), /<g class="badge lost"><circle cx="156" cy="64" r="9"\/>/);
  });

  await t.test("draws a callout only in the steps that make it active, with a line to its point", () => {
    const d = small();
    d.height = 200;
    d.callouts = [{ id: "note", x: 160, y: 120, w: 120, text: "B waits for A here, for a long time.", to: [320, 88], warning: true }];
    d.steps.push({ text: "B waits.", active: ["note"] });
    assert.doesNotMatch(stepSvg(d, 1), /class="callout/);
    const svg = stepSvg(d, 2);
    assert.match(svg, /<g class="callout warning"><line x1="280" y1="120" x2="320" y2="88" class="callout-line"\/>/);
    assert.match(svg, /<text x="170" y="139">B waits for A<\/text><text x="170" y="154">here, for a long<\/text><text x="170" y="169">time.<\/text>/);
  });

  await t.test("draws a circle, a person and a cylinder, with the texts inside each shape", () => {
    const d = small();
    d.height = 200;
    Object.assign(d.boxes[0], { shape: "person", sub: "a user" });
    Object.assign(d.boxes[1], { shape: "circle", h: 60 });
    d.frames = [{ id: "db", x: 20, y: 110, w: 360, h: 80, label: "Database", shape: "cylinder" }];
    const svg = stepSvg(d, 1);
    assert.match(svg, /<g class="icon"><circle cx="36" cy="58" r="5"\/>/);
    assert.match(svg, /<text x="56" y="60" class="box-title">A<\/text>/);
    assert.match(svg, /<ellipse cx="320" cy="70" rx="60" ry="30" class="shape"\/><text x="320" y="74" class="box-title" text-anchor="middle">B<\/text>/);
    assert.match(svg, /<path d="M20 120 A180 10 0 0 1 380 120 V180 A180 10 0 0 1 20 180 Z" class="panel"\/><path d="M20 120 A180 10 0 0 0 380 120" class="rim"\/>/);
    assert.match(svg, /<text x="34" y="150" class="t-label" style="font-size:12px">Database<\/text>/);
  });

  await t.test("centres the texts of a cylinder box in its body, below the rim", () => {
    const d = small();
    d.height = 140;
    Object.assign(d.boxes[1], { shape: "cylinder", h: 80, sub: "rows" });
    assert.match(stepSvg(d, 1), /<text x="270" y="82" class="box-title">B<\/text><text x="270" y="98" class="box-sub">rows<\/text>/);
  });

  await t.test("puts the crash mark of a circle on the circle, not at the corner of its rectangle", () => {
    const d = small();
    Object.assign(d.boxes[1], { shape: "circle", h: 60 });
    d.steps[0].badges = { b: "crash" };
    assert.match(stepSvg(d, 1), /<g class="badge crash"><circle cx="362.42640687119285" cy="48.78679656440357" r="10"\/>/);
  });

  await t.test("the caption holds the step number, the phase and the text", () => {
    const svg = stepSvg(small(), 1, { caption: true });
    assert.match(svg, /Step 1 of 1<tspan dx="14" class="caption-phase">ONE<\/tspan>/);
    assert.match(svg, /class="caption-text">A sends to B\.</);
  });

  await t.test("each step of a diagram has the same height, also with captions of different lengths", () => {
    const d = small();
    d.steps.push({ text: "B answers. ".repeat(40) });
    const height = svg => Number(svg.match(/height="([0-9.]+)"/)[1]);
    assert.strictEqual(height(stepSvg(d, 1, { caption: true })), height(stepSvg(d, 2, { caption: true })));
  });

  await t.test("the dark theme draws on the dark background", () => {
    assert.match(stepSvg(small(), 1, { theme: "dark" }), /<rect width="100%" height="100%" fill="#10191e"\/>/);
  });

  await t.test("a step that does not exist is refused", () => {
    assert.throws(() => stepSvg(small(), 2), /small has no step 2: its steps are 1 to 1/);
  });

  await t.test("a long caption breaks into lines at spaces", () => {
    assert.deepStrictEqual(wrap("aa bb cc dd", 5), ["aa bb", "cc dd"]);
  });
});

test("animatedSvg", async t => {
  const d = small();
  d.steps.push({ phase: "Two", text: "B answers.", active: ["ab<", "b"] });

  await t.test("holds each step, and shows step 2 after the seconds of step 1", () => {
    const svg = animatedSvg(d, { seconds: 3 });
    assert.match(svg, /<g class="step first" style="animation-delay: 0s">/);
    assert.match(svg, /<g class="step" style="animation-delay: 3s">/);
    assert.match(svg, /animation: show-step 6s linear infinite/);
    assert.match(svg, /@keyframes show-step \{ 0% \{ visibility: visible; \} 50% \{ visibility: hidden; \}/);
  });

  await t.test("moves the label of a message in place of the dot", () => {
    const withMessage = small();
    withMessage.steps[0].messages = { ab: "GET /" };
    assert.match(animatedSvg(withMessage), /<g class="moving"><g class="message">.*GET \/.*<animateMotion/);
  });

  await t.test("moves a dot along each active arrow", () => {
    assert.match(animatedSvg(d), /<animateMotion dur="1.3s" repeatCount="indefinite" path="M140 64 H260" keyPoints="1;0"/);
  });

  await t.test("is as high as the drawing and the longest caption", () => {
    const height = svg => Number(svg.match(/height="([0-9.]+)"/)[1]);
    assert.ok(height(animatedSvg(d, { caption: true })) > d.height);
  });
});

test("the command line", async t => {
  await t.test("svg --all writes one file for each step", () => {
    const out = tempFolder();
    run("svg", hello, "--all", "-o", out);
    assert.deepStrictEqual(fs.readdirSync(out).sort(), ["hello-01.svg", "hello-02.svg", "hello-03.svg", "hello-04.svg"]);
  });

  await t.test("svg --step writes the file of that step only", () => {
    const out = tempFolder();
    run("svg", hello, "--step", "3", "-o", out);
    assert.deepStrictEqual(fs.readdirSync(out), ["hello-03.svg"]);
  });

  await t.test("png --step writes a PNG at two pixels for each unit", { skip: noChrome }, () => {
    const out = tempFolder();
    run("png", hello, "--step", "2", "-o", out);
    assert.deepStrictEqual(pngSize(fs.readFileSync(path.join(out, "hello-02.png"))), { width: 1520, height: 460 });
  });

  await t.test("svg --animated writes one file for the diagram", () => {
    const out = tempFolder();
    run("svg", hello, "--animated", "--seconds", "2", "-o", out);
    assert.deepStrictEqual(fs.readdirSync(out), ["hello.svg"]);
  });

  await t.test("gif writes one GIF for the diagram", { skip: noChromeOrFfmpeg }, () => {
    const out = tempFolder();
    run("gif", hello, "--scale", "1", "-o", out);
    const gif = fs.readFileSync(path.join(out, "hello.gif"));
    assert.strictEqual(gifDelays(gif).length, 4);
  });

  await t.test("gif holds every step, so it refuses --step", () => {
    assert.throws(() => run("gif", hello, "--step", "2"), /a GIF always holds every step: leave out --step/);
  });

  await t.test("svg needs one of --step, --all and --animated", () => {
    assert.throws(() => run("svg", hello), /give one of --step, --all, --animated/);
    assert.throws(() => run("svg", hello, "--all", "--animated"), /give one of --step, --all, --animated/);
  });

  await t.test("png has no --animated", () => {
    assert.throws(() => run("png", hello, "--animated"), /give one of --step, --all\n/);
  });
});

test("svgToPng", { skip: noChrome }, async t => {
  await t.test("draws the SVG at the scale that it gets", async () => {
    const png = await svgToPng(stepSvg(small(), 1), { scale: 1 });
    assert.strictEqual(png.subarray(1, 4).toString(), "PNG");
    assert.deepStrictEqual(pngSize(png), { width: 400, height: 120 });
  });
});

test("pngsToGif", { skip: noChromeOrFfmpeg }, async t => {
  await t.test("holds one frame for each step, each for the seconds that it gets", async () => {
    const d = small();
    d.steps.push({ text: "B answers.", active: ["ab<"] });
    const gif = await pngsToGif(await svgsToPngs([stepSvg(d, 1), stepSvg(d, 2)], { scale: 1 }), { seconds: 2 });
    assert.strictEqual(gif.subarray(0, 6).toString(), "GIF89a");
    assert.deepStrictEqual([gif.readUInt16LE(6), gif.readUInt16LE(8)], [400, 120]);
    assert.deepStrictEqual(gifDelays(gif), [200, 200]);
  });
});

test("the plugin", async t => {
  const root = path.join(__dirname, "..");

  await t.test("has the version of the package", () => {
    const plugin = JSON.parse(fs.readFileSync(path.join(root, ".claude-plugin", "plugin.json"), "utf8"));
    assert.strictEqual(plugin.version, require("../package.json").version);
  });

  await t.test("each path that the skill names in the plugin folder exists", () => {
    const skill = fs.readFileSync(path.join(root, "skills", "step-diagrams", "SKILL.md"), "utf8");
    const named = [...skill.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([\w./-]+)/g)].map(m => m[1]);
    assert.ok(named.includes("cli.js"));
    for (const file of named) assert.ok(fs.existsSync(path.join(root, file)), `the skill names ${file}, which does not exist`);
  });
});
