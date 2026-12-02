const { pathPoints, pathMiddle } = require("./geometry");
const { calloutLayout, bracketLayout, PERSON_WIDTH, NUMBER_RADIUS } = require("./markup");
const { COLOR_NAMES } = require("./theme");

const CHAR_WIDTH = { plain: 6.2, small: 5.7, muted: 6.2, label: 7.0, title: 8.1, mono: 7.2, code: 7.9, head: 7.0, "mono-small": 6.3, list: 6.3, accent: 6.4, done: 6.4, failed: 6.4 };
const BOX_TITLE = 7.8, BOX_SUB = 6.1, FRAME_LABEL = 6.6, MESSAGE = 6, ARROW_LABEL = 5.7, BRACKET_LABEL = 7.0;

function bracketProblem(br) {
  if ((br.w === undefined) === (br.h === undefined)) return "needs either w or h";
  const sides = br.w !== undefined ? ["up", "down"] : ["left", "right"];
  if (!sides.includes(br.side)) return `has the side "${br.side}": a bracket with ${br.w !== undefined ? "w" : "h"} takes ${sides.join(" or ")}`;
  return null;
}

const inside = (p, r, pad) => p[0] > r.x - pad && p[0] < r.x + r.w + pad && p[1] > r.y - pad && p[1] < r.y + r.h + pad;

function segmentCrosses(a, b, r) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.ceil(length / 2));
  for (let i = 0; i <= n; i++) {
    const p = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
    if (inside(p, r, -2)) return true;
  }
  return false;
}

function textRect(t, value, width) {
  const w = String(value ?? "").length * width;
  const x = t.anchor === "middle" ? t.x - w / 2 : t.anchor === "end" ? t.x - w : t.x;
  return { x, y: t.y - 10, w, h: 13 };
}

function checkDiagram(d) {
  const problems = [];
  const say = message => problems.push(`${d.id}: ${message}`);
  const elementIds = new Set(), textIds = new Set(), listIds = new Set(), tableIds = new Set();
  const arrowIds = new Set((d.arrows || []).map(a => a.id));
  const addId = (id, kind) => {
    if (!id) return;
    if (elementIds.has(id)) say(`the id "${id}" is used twice`);
    elementIds.add(id);
    if (kind === "text") textIds.add(id);
    if (kind === "list") listIds.add(id);
    if (kind === "table") tableIds.add(id);
  };
  for (const f of d.frames || []) addId(f.id);
  for (const b of d.boxes || []) { addId(b.id); addId(b.titleId, "text"); addId(b.subId, "text"); }
  for (const t of d.texts || []) addId(t.id, "text");
  for (const l of d.lists || []) addId(l.id, "list");
  for (const t of d.tables || []) addId(t.id, "table");
  for (const c of d.callouts || []) addId(c.id);
  for (const br of d.brackets || []) addId(br.id);
  for (const a of d.arrows || []) { addId(a.id); for (const l of a.labels || []) addId(l.id, "text"); }

  const knownColor = c => c === undefined || COLOR_NAMES.includes(c);
  const colors = COLOR_NAMES.join(", ");
  for (const a of d.arrows || []) if (!knownColor(a.color)) say(`arrow ${a.id}: the color "${a.color}" does not exist: use ${colors}`);
  for (const b of d.boxes || []) if (!knownColor(b.tone)) say(`box ${b.id}: the tone "${b.tone}" does not exist: use ${colors}`);
  const brackets = [];
  for (const br of d.brackets || []) {
    const name = `bracket ${br.id || br.label}`;
    if (!knownColor(br.color)) say(`${name}: the color "${br.color}" does not exist: use ${colors}`);
    const problem = bracketProblem(br);
    if (problem) say(`${name} ${problem}`);
    else brackets.push(br);
  }

  const inView = r => r.x >= 0 && r.y >= 0 && r.x + r.w <= d.width + 0.5 && r.y + r.h <= d.height + 0.5;
  for (const f of d.frames || []) if (!inView(f)) say(`frame ${f.id || f.label} is outside the drawing`);
  for (const b of d.boxes || []) if (!inView({ ...b, h: b.h || 48 })) say(`box ${b.id} is outside the drawing`);
  for (const c of d.callouts || []) {
    if (!inView({ ...c, h: calloutLayout(c).h })) say(`callout ${c.id} is outside the drawing`);
    if (c.to && !inView({ x: c.to[0], y: c.to[1], w: 0, h: 0 })) say(`callout ${c.id} points outside the drawing`);
  }
  const tableWidth = t => t.columns.reduce((sum, c) => sum + c.width, 0);
  for (const t of d.tables || []) if (t.x < 0 || t.x + tableWidth(t) > d.width + 0.5) say(`table ${t.id} is wider than the drawing`);
  for (const br of brackets) if (!inView({ x: br.x, y: br.y, w: br.w || 0, h: br.h || 0 })) say(`bracket ${br.id || br.label} is outside the drawing`);

  (d.steps || []).forEach((s, i) => {
    const where = `step ${i + 1}`;
    for (const key of ["failed", "stopped", "hidden", "filled"]) for (const id of s[key] || []) if (!elementIds.has(id)) say(`${where}: ${key} names "${id}", which is not an element`);
    for (const entry of s.active || []) { const id = entry.replace(/<$/, ""); if (!elementIds.has(id)) say(`${where}: active names "${id}", which is not an element`); }
    for (const id of Object.keys(s.texts || {})) if (!textIds.has(id)) say(`${where}: texts names "${id}", which is not a text`);
    for (const id of Object.keys(s.lists || {})) if (!listIds.has(id)) say(`${where}: lists names "${id}", which is not a list`);
    for (const [id, kind] of Object.entries(s.badges || {})) {
      const onPart = [...(d.boxes || []), ...(d.frames || [])].some(p => p.id === id);
      if (!onPart && !arrowIds.has(id)) say(`${where}: badges names "${id}", which is not a box, a frame or an arrow`);
      else if (kind === "crash" && !onPart) say(`${where}: badges gives "crash" to the arrow "${id}": use crash on a box or a frame`);
      else if (kind === "lost" && onPart) say(`${where}: badges gives "lost" to "${id}": use lost on an arrow`);
      else if (kind !== "crash" && kind !== "lost") say(`${where}: badges gives "${kind}" to "${id}": use crash or lost`);
    }
    for (const [id, rows] of Object.entries(s.tables || {})) {
      const table = (d.tables || []).find(t => t.id === id);
      if (!table) { say(`${where}: tables names "${id}", which is not a table`); continue; }
      const widest = Math.max(0, ...rows.map(row => row.length));
      if (widest > table.columns.length) say(`${where}: a row of the table "${id}" has ${widest} cells, and the table has ${table.columns.length} columns`);
    }
    const activeIds = new Set((s.active || []).map(entry => entry.replace(/<$/, "")));
    for (const id of Object.keys(s.messages || {})) {
      if (!arrowIds.has(id)) say(`${where}: messages names "${id}", which is not an arrow`);
      else if (!activeIds.has(id)) say(`${where}: messages names the arrow "${id}", which is not active in this step`);
    }
    if (!s.text) say(`${where} has no text`);
  });

  const values = id => [...new Set((d.steps || []).map(s => (s.texts || {})[id]).filter(v => v !== undefined))];
  for (const b of d.boxes || []) {
    if (b.shape === "cylinder" && (b.sub !== undefined || b.subId) && (b.h || 48) < 64) say(`box ${b.id}: a cylinder with a second line needs a height of at least 64`);
    const room = b.shape === "circle" ? b.w * 0.7 : b.shape === "person" ? b.w - 16 - PERSON_WIDTH : b.center ? b.w - 6 : b.w - 16;
    for (const title of [b.title, ...(b.titleId ? values(b.titleId) : [])]) if (String(title ?? "").length * BOX_TITLE > room) say(`box ${b.id}: the title "${title}" is too long for its width`);
    for (const sub of [b.sub, ...(b.subId ? values(b.subId) : [])]) if (sub && String(sub).length * BOX_SUB > room) say(`box ${b.id}: the text "${sub}" is too long for its width`);
  }

  for (const t of d.tables || []) {
    t.columns.forEach((column, c) => {
      const cells = new Set((d.steps || []).flatMap(s => ((s.tables || {})[t.id] || []).map(row => row[c])).filter(cell => cell !== undefined).map(cell => String(cell !== null && typeof cell === "object" ? cell.text : cell)));
      const width = CHAR_WIDTH[column.style || "list"] || 6.2;
      for (const cell of cells) if (cell.length * width > column.width - 8) say(`table ${t.id}: the cell "${cell}" is too long for the column "${column.title}"`);
    });
  }

  const boxes = (d.boxes || []).map(b => ({ ...b, h: b.h || 48 }));
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) say(`boxes ${a.id} and ${b.id} overlap`);
  }

  const bracketTexts = brackets.flatMap(br => {
    const layout = bracketLayout(br);
    return layout.lines.map(l => ({ name: `the bracket label "${l.text}"`, ...textRect({ x: l.x, y: l.y, anchor: layout.anchor }, l.text, l.cls === "bracket-label" ? BRACKET_LABEL : BOX_SUB) }));
  });
  const numbers = (d.arrows || []).filter(a => a.number !== undefined).map(a => {
    const [x, y] = a.numberAt || pathMiddle(a.path);
    return { name: `the number "${a.number}" of the arrow "${a.id}"`, x: x - NUMBER_RADIUS, y: y - NUMBER_RADIUS, w: 2 * NUMBER_RADIUS, h: 2 * NUMBER_RADIUS };
  });
  const obstacles = [
    ...boxes.map(b => ({ name: `box ${b.id}`, ...b })),
    ...(d.frames || []).filter(f => (f.style || "panel") === "panel").map(f => ({ name: `panel ${f.id || f.label}`, ...f })),
    ...(d.texts || []).filter(t => !t.id && !t.rotate).map(t => ({ name: `the text "${t.value}"`, ...textRect(t, t.value, CHAR_WIDTH[t.style || "small"] || 6) })),
    ...(d.frames || []).filter(f => f.label).map(f => ({ name: `the label "${f.label}"`, ...textRect({ x: f.x + 14, y: f.y + 20 }, f.label, FRAME_LABEL) })),
    ...bracketTexts,
  ];
  const texts = [
    ...(d.texts || []).filter(t => !t.id && !t.rotate).map(t => ({ name: `the text "${t.value}"`, ...textRect(t, t.value, CHAR_WIDTH[t.style || "small"] || 6) })),
    ...(d.frames || []).filter(f => f.label).map(f => ({ name: `the label "${f.label}"`, ...textRect({ x: f.x + 14, y: f.y + 20 }, f.label, FRAME_LABEL) })),
    ...(d.arrows || []).flatMap(a => (a.labels || []).filter(l => !l.id).map(l => ({ name: `the label "${l.text}"`, ...textRect(l, l.text, ARROW_LABEL) }))),
    ...bracketTexts,
    ...numbers,
  ];
  const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const reported = new Set();
  (d.steps || []).forEach((s, i) => {
    for (const [id, message] of Object.entries(s.messages || {})) {
      const arrow = (d.arrows || []).find(a => a.id === id);
      if (!arrow) continue;
      const [x, y] = pathMiddle(arrow.path), w = String(message).length * MESSAGE + 12;
      const covered = texts.find(t => overlaps({ x: x - w / 2, y: y - 8, w, h: 16 }, t));
      const problem = covered && `step ${i + 1}: the message "${message}" on the arrow "${id}" covers ${covered.name} in a still image`;
      if (problem && !reported.has(problem)) { reported.add(problem); say(problem); }
    }
  });

  for (const a of d.arrows || []) {
    if (a.crossingAllowed) continue;
    let points;
    try { points = pathPoints(a.path); } catch (e) { say(`arrow ${a.id}: ${e.message}`); continue; }
    const start = points[0], end = points[points.length - 1];
    for (const o of obstacles) {
      if (inside(start, o, 3) || inside(end, o, 3)) continue;
      for (let i = 1; i < points.length; i++) if (segmentCrosses(points[i - 1], points[i], o)) { say(`arrow ${a.id} crosses ${o.name}`); break; }
    }
  }
  return problems;
}

module.exports = { checkDiagram };
