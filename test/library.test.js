const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { build, check } = require("../src/build");
const { pathPoints } = require("../src/check");
const { stepStates, partState } = require("../src/steps");

const examples = path.join(__dirname, "..", "examples");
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

test("examples", async t => {
  for (const file of ["hello/diagram.js", "elixir-phoenix-runtime/page.js"]) {
    await t.test(`${file} has no problems and builds`, () => {
      const input = require(path.join(examples, file));
      assert.deepStrictEqual(check(input), []);
      const html = build(input, { dir: path.dirname(path.join(examples, file)) });
      assert.match(html, /^<!doctype html>/);
      assert.match(html, /function mountDiagram/);
    });
  }
});

test("build", async t => {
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

  await t.test("a box outside the drawing is reported", () => {
    const d = small();
    d.boxes[1].x = 350;
    assert.ok(check(d).includes("small: box b is outside the drawing"));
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
