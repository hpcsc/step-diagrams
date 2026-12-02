const fs = require("fs");
const path = require("path");

const { esc, stepStates, partState, listItemsSvg, tableRowsSvg, badgeSvg, messageSvg, dotSvg } = require("./steps");
const { pathMiddle, pathNearEnd } = require("./geometry");
const { tokensCss, namedCss, COLOR_NAMES } = require("./theme");

const readSource = name => fs.readFileSync(path.join(__dirname, name), "utf8");
const diagramCss = readSource("diagram.css") + namedCss;
const css = tokensCss + readSource("page.css") + diagramCss;
const runtime = [esc, stepStates, partState, listItemsSvg, tableRowsSvg, badgeSvg, messageSvg, dotSvg].map(f => f.toString()).join("\n\n") + "\n\n" + readSource("runtime.js");

const STATE_CLASSES = ["active", "failed", "stopped", "filled"];
const CALLOUT = { charWidth: 6.2, padding: 10, lineHeight: 15 };

function wrap(text, maxChars) {
  const lines = [];
  let line = "";
  for (const word of String(text).split(" ")) {
    if (line && line.length + 1 + word.length > maxChars) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function calloutLayout(c) {
  const lines = wrap(c.text, Math.floor((c.w - 2 * CALLOUT.padding) / CALLOUT.charWidth));
  const h = 2 * CALLOUT.padding + lines.length * CALLOUT.lineHeight - 3;
  const clamp = (value, low, high) => Math.min(Math.max(value, low), high);
  const from = c.to ? [clamp(c.to[0], c.x, c.x + c.w), clamp(c.to[1], c.y, c.y + h)] : null;
  return { lines, h, from };
}

function partAttributes(view, id, optional = false) {
  if (!view.state) return { classes: "", data: id ? ` data-id="${esc(id)}"` : "" };
  if (!id) return { classes: "", data: "" };
  const part = partState(view.state, id, optional);
  if (part.hidden) return null;
  return { classes: STATE_CLASSES.filter(name => part[name]).map(name => " " + name).join(""), data: "" };
}

function textSlot(view, id, value) {
  if (!id) return { data: "", value };
  if (!view.state) return { data: ` data-text="${esc(id)}" data-value="${esc(value)}"`, value };
  return { data: "", value: view.state.texts[id] ?? value };
}

function cylinderSvg(x, y, w, h, classes, data = "") {
  const ry = Math.min(10, h / 6), rx = w / 2;
  const body = `<path d="M${x} ${y + ry} A${rx} ${ry} 0 0 1 ${x + w} ${y + ry} V${y + h - ry} A${rx} ${ry} 0 0 1 ${x} ${y + h - ry} Z" class="${classes}"${data}/>`;
  return { ry, svg: `${body}<path d="M${x} ${y + ry} A${rx} ${ry} 0 0 0 ${x + w} ${y + ry}" class="rim"${data}/>` };
}

function opener(part, view) {
  if (view.state || !part.opens) return { classes: "", data: "", focus: "" };
  const title = part.opens.title || part.opens.id;
  return {
    classes: " opens",
    data: ` data-opens="d-${esc(part.opens.id)}"`,
    focus: ` tabindex="0" role="button" aria-label="Open the closer diagram: ${esc(title)}"`,
  };
}

function openMarkSvg(x, y) {
  return `<g class="open-mark"><circle cx="${x}" cy="${y}" r="7"/><path d="M${x - 3} ${y} H${x + 3} M${x} ${y - 3} V${y + 3}"/></g>`;
}

function frameSvg(f, view) {
  const part = partAttributes(view, f.id);
  if (!part) return "";
  const opens = opener(f, view);
  const classes = (f.style || "panel") + part.classes + opens.classes;
  const data = part.data + opens.data;
  const cylinder = f.shape === "cylinder" ? cylinderSvg(f.x, f.y, f.w, f.h, classes, data + opens.focus) : null;
  const labelY = f.y + 20 + (cylinder ? 2 * cylinder.ry : 0);
  const label = f.label ? `\n      <text x="${f.x + 14}" y="${labelY}" class="t-label${part.classes}${opens.classes}" style="font-size:12px"${data}>${esc(f.label)}</text>` : "";
  const outline = cylinder ? cylinder.svg : `<rect x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" rx="${f.rx ?? 10}" class="${classes}"${data}${opens.focus}/>`;
  const mark = opens.data ? openMarkSvg(f.x + f.w - 16, f.y + (cylinder ? 2 * cylinder.ry : 0) + 16) : "";
  return `\n      ${outline}${label}${mark}`;
}

const PERSON_WIDTH = 26;

function boxOutline(b, h) {
  if (b.shape === "circle") return { svg: `<ellipse cx="${b.x + b.w / 2}" cy="${b.y + h / 2}" rx="${b.w / 2}" ry="${h / 2}" class="shape"/>`, left: 0, top: 0, center: true };
  if (b.shape === "cylinder") {
    const cylinder = cylinderSvg(b.x, b.y, b.w, h, "shape");
    return { svg: cylinder.svg, left: 0, top: 2 * cylinder.ry, bottom: cylinder.ry, center: b.center, middle: true };
  }
  const rect = `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${h}" rx="7" class="shape"/>`;
  if (b.shape === "person") {
    const cx = b.x + 16, cy = b.y + h / 2;
    const icon = `<g class="icon"><circle cx="${cx}" cy="${cy - 6}" r="5"/><path d="M${cx - 9} ${cy + 11} C${cx - 9} ${cy + 1} ${cx + 9} ${cy + 1} ${cx + 9} ${cy + 11} Z"/></g>`;
    return { svg: rect + icon, left: PERSON_WIDTH, top: 0, center: b.center };
  }
  return { svg: rect, left: 0, top: 0, center: b.center };
}

function boxSvg(b, view) {
  const part = partAttributes(view, b.id);
  if (!part) return "";
  const h = b.h || 48, hasSub = b.sub !== undefined || b.subId;
  const opens = opener(b, view);
  const classes = ["box", b.style, b.tone && `tone-${b.tone}`].filter(Boolean).join(" ") + part.classes + opens.classes;
  const outline = boxOutline(b, h);
  const x = b.x + outline.left, w = b.w - outline.left, y = b.y + outline.top, inner = h - outline.top - (outline.bottom || 0);
  const tx = outline.center ? x + w / 2 : x + 10;
  const anchor = outline.center ? ' text-anchor="middle"' : "";
  const middle = outline.center || outline.middle;
  const titleY = middle ? (hasSub ? y + inner / 2 - 3 : y + inner / 2 + 4) : (hasSub ? y + 20 : y + inner / 2 + 4);
  const subY = middle ? y + inner / 2 + 13 : y + 37;
  const line = (id, value, y, cls) => {
    const linePart = partAttributes(view, id);
    if (!linePart) return "";
    const slot = textSlot(view, id, value);
    return `<text x="${tx}" y="${y}" class="${cls}${linePart.classes}"${anchor}${linePart.data}${slot.data}>${esc(slot.value)}</text>`;
  };
  const sub = hasSub ? line(b.subId, b.sub, subY, "box-sub") : "";
  const mark = opens.data ? openMarkSvg(b.x + b.w - 11, b.y + (b.shape === "cylinder" ? Math.min(10, h / 6) * 2 : 0) + 11) : "";
  return `\n      <g class="${classes}"${part.data}${opens.data}${opens.focus}>${outline.svg}${line(b.titleId, b.title, titleY, "box-title")}${sub}${mark}</g>`;
}

function textSvg(t, view) {
  const part = partAttributes(view, t.id);
  if (!part) return "";
  const anchor = t.anchor ? ` text-anchor="${t.anchor}"` : "";
  const place = t.rotate ? `transform="translate(${t.x} ${t.y}) rotate(${t.rotate})"` : `x="${t.x}" y="${t.y}"`;
  const slot = textSlot(view, t.id, t.value);
  return `\n      <text ${place} class="t-${t.style || "small"}${part.classes}"${anchor}${part.data}${slot.data}>${esc(slot.value)}</text>`;
}

function listSvg(l, view) {
  const list = { x: l.x, y: l.y, gap: l.gap || 18, style: l.style || "list", empty: l.empty };
  if (!view.state) {
    return `\n      <g data-id="${esc(l.id)}" data-list="${esc(l.id)}" data-x="${list.x}" data-y="${list.y}" data-gap="${list.gap}" data-style="${list.style}" data-empty="${esc(list.empty)}"></g>`;
  }
  if (!partAttributes(view, l.id)) return "";
  return `\n      <g>${listItemsSvg(view.state.lists[l.id] || [], list)}</g>`;
}

function tableLayout(t) {
  let x = t.x;
  const columns = t.columns.map(c => {
    const column = { x, style: c.style || "list" };
    x += c.width;
    return column;
  });
  return { x: t.x, y: t.y, gap: t.gap || 22, columns, empty: t.empty };
}

function tableSvg(t, view) {
  const part = partAttributes(view, t.id);
  if (!part) return "";
  const table = tableLayout(t);
  const titles = t.columns.map((c, i) => `<text x="${table.columns[i].x}" y="${t.y}" class="t-head">${esc(c.title)}</text>`).join("");
  const rows = view.state
    ? `<g>${tableRowsSvg(view.state.tables[t.id] || [], table)}</g>`
    : `<g data-table="${esc(t.id)}" data-layout="${esc(JSON.stringify(table))}"></g>`;
  return `\n      <g${part.data}>${titles}${rows}</g>`;
}

function arrowSvg(a, view) {
  const part = partAttributes(view, a.id, a.optional);
  if (!part) return "";
  const labels = (a.labels || []).map(l => {
    const labelPart = partAttributes(view, l.id);
    if (!labelPart) return "";
    const anchor = l.anchor ? ` text-anchor="${l.anchor}"` : "";
    const classes = labelPart.classes ? ` class="${labelPart.classes.trim()}"` : "";
    const slot = textSlot(view, l.id, l.text);
    return `<text x="${l.x}" y="${l.y}"${classes}${anchor}${labelPart.data}${slot.data}>${esc(slot.value)}</text>`;
  }).join("");
  const edgeClass = "edge" + (a.dashed ? " dashed" : "");
  const arrowClass = "arrow" + (a.color ? ` c-${a.color}` : "") + (a.thick ? " thick" : "");
  const head = `url(#${view.prefix}-${headName(a.color)})`;
  const middle = pathMiddle(a.path);
  const number = a.number === undefined ? "" : numberSvg(a.number, ...(a.numberAt || middle));
  if (!view.state) {
    const optional = a.optional ? ' data-optional="true" hidden' : "";
    return `\n      <g class="${arrowClass}" data-id="${esc(a.id)}" data-arrow data-middle="${middle.join(" ")}"${optional}><path d="${a.path}" class="${edgeClass}" marker-end="${head}"${a.both ? ` marker-start="${head}"` : ""}/>${labels}${number}<g class="dots"></g></g>`;
  }
  const entry = view.state.active.find(e => e.id === a.id);
  const ends = a.both ? ["end", "start"] : [entry && entry.reverse ? "start" : "end"];
  const markers = ends.map(end => ` marker-${end}="${head}"`).join("");
  const message = entry && (view.state.messages || {})[a.id];
  const token = !entry ? "" : view.dots ? dotSvg(a.path, entry.reverse, message) : message ? messageSvg(message, ...middle) : "";
  const dots = token ? `<g class="dots">${token}</g>` : "";
  return `\n      <g class="${arrowClass}${part.classes}"><path d="${a.path}" class="${edgeClass}"${markers}/>${labels}${number}${dots}</g>`;
}

const NUMBER_RADIUS = 10;

function numberSvg(text, x, y) {
  return `<g class="number"><circle cx="${x}" cy="${y}" r="${NUMBER_RADIUS}"/><text x="${x}" y="${y + 4}" text-anchor="middle">${esc(text)}</text></g>`;
}

const BRACKET = { tick: 8, gap: 6, line: 15 };

function bracketLayout(br) {
  const across = br.w !== undefined;
  const sign = br.side === "up" || br.side === "left" ? -1 : 1;
  const lines = [{ text: br.label, cls: "bracket-label" }, ...(br.sub !== undefined ? [{ text: br.sub, cls: "bracket-sub" }] : [])];
  if (across) {
    const tick = br.y - sign * BRACKET.tick;
    const path = `M${br.x} ${tick} V${br.y} H${br.x + br.w} V${tick}`;
    const x = br.x + br.w / 2;
    const firstY = sign < 0 ? br.y - BRACKET.gap - (lines.length - 1) * BRACKET.line : br.y + BRACKET.gap + 10;
    return { path, anchor: "middle", lines: lines.map((l, i) => ({ ...l, x, y: firstY + i * BRACKET.line })) };
  }
  const tick = br.x - sign * BRACKET.tick;
  const path = `M${tick} ${br.y} H${br.x} V${br.y + br.h} H${tick}`;
  const x = br.x + sign * BRACKET.gap;
  const firstY = br.y + br.h / 2 + 4 - ((lines.length - 1) * BRACKET.line) / 2;
  return { path, anchor: sign < 0 ? "end" : "start", lines: lines.map((l, i) => ({ ...l, x, y: firstY + i * BRACKET.line })) };
}

function bracketSvg(br, view) {
  const part = partAttributes(view, br.id);
  if (!part) return "";
  const layout = bracketLayout(br);
  const classes = "bracket" + (br.color ? ` c-${br.color}` : "") + part.classes;
  const texts = layout.lines.map(l => `<text x="${l.x}" y="${l.y}" class="${l.cls}" text-anchor="${layout.anchor}">${esc(l.text)}</text>`).join("");
  return `\n      <g class="${classes}"${part.data}><path d="${layout.path}"/>${texts}</g>`;
}

const headName = color => (color ? `head-${color}` : "head");

const BADGE_FROM_END = 16;

function badgePlaces(d, id) {
  const part = [...(d.boxes || []), ...(d.frames || [])].find(p => p.id === id);
  if (part) {
    const h = part.h || 48;
    const corner = part.shape === "circle"
      ? [part.x + part.w / 2 + (part.w / 2) * Math.SQRT1_2, part.y + h / 2 - (h / 2) * Math.SQRT1_2]
      : [part.x + part.w - 2, part.y + (part.shape === "cylinder" ? Math.min(10, h / 6) : 2)];
    return { forward: corner, backward: corner };
  }
  const arrow = (d.arrows || []).find(a => a.id === id);
  return { forward: pathNearEnd(arrow.path, BADGE_FROM_END), backward: pathNearEnd(arrow.path, BADGE_FROM_END, true) };
}

function badgesSvg(d, view) {
  const ids = [...new Set((d.steps || []).flatMap(s => Object.keys(s.badges || {})))];
  return ids.map(id => {
    const places = badgePlaces(d, id);
    if (!view.state) return `\n      <g data-badge="${esc(id)}" data-forward="${places.forward.join(" ")}" data-backward="${places.backward.join(" ")}"></g>`;
    const kind = (view.state.badges || {})[id];
    if (!kind || partState(view.state, id, false).hidden) return "";
    const entry = view.state.active.find(e => e.id === id);
    return "\n      " + badgeSvg(kind, ...(entry && entry.reverse ? places.backward : places.forward));
  }).join("");
}

function calloutSvg(c, view) {
  const part = partAttributes(view, c.id, true);
  if (!part) return "";
  const { lines, h, from } = calloutLayout(c);
  const pointer = from && (from[0] !== c.to[0] || from[1] !== c.to[1])
    ? `<line x1="${from[0]}" y1="${from[1]}" x2="${c.to[0]}" y2="${c.to[1]}" class="callout-line"/><circle cx="${c.to[0]}" cy="${c.to[1]}" r="3" class="callout-point"/>`
    : "";
  const text = lines.map((line, i) => `<text x="${c.x + CALLOUT.padding}" y="${c.y + CALLOUT.padding + 9 + i * CALLOUT.lineHeight}">${esc(line)}</text>`).join("");
  const hidden = view.state ? "" : ' data-optional="true" hidden';
  return `\n      <g class="callout${c.warning ? " warning" : ""}"${part.data}${hidden}>${pointer}<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${h}" rx="6"/>${text}</g>`;
}

function markersSvg(prefix) {
  const marker = color => `<marker id="${prefix}-${headName(color)}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="${color ? `m-${color}` : "head"}"/></marker>`;
  return `<defs>${[null, ...COLOR_NAMES].map(marker).join("")}</defs>`;
}

function drawingSvg(d, view) {
  return [
    ...(d.frames || []).map(f => frameSvg(f, view)),
    ...(d.boxes || []).map(b => boxSvg(b, view)),
    ...(d.brackets || []).map(br => bracketSvg(br, view)),
    ...(d.texts || []).map(t => textSvg(t, view)),
    ...(d.lists || []).map(l => listSvg(l, view)),
    ...(d.tables || []).map(t => tableSvg(t, view)),
    ...(d.arrows || []).map(a => arrowSvg(a, view)),
    badgesSvg(d, view),
    ...(d.callouts || []).map(c => calloutSvg(c, view)),
  ].join("");
}

function levelsOf(d, seen = new Map()) {
  if (seen.has(d.id)) return [...seen.values()];
  seen.set(d.id, d);
  for (const part of [...(d.boxes || []), ...(d.frames || [])]) if (part.opens && typeof part.opens === "object") levelsOf(part.opens, seen);
  return [...seen.values()];
}

function figureHtml(d) {
  const levels = levelsOf(d);
  if (levels.length === 1) return diagramHtml(d);
  const players = levels.map((level, i) => diagramHtml(level, { hidden: i > 0 })).join("");
  return `\n<div class="levels" data-levels>\n  <nav class="crumbs" aria-label="Levels" data-crumbs></nav>${players}\n</div>`;
}

function diagramHtml(d, { hidden = false } = {}) {
  const prefix = "d-" + d.id;
  const json = JSON.stringify(d.steps).replace(/</g, "\\u003c");
  return `
<div class="diagram-player" id="${prefix}" data-diagram data-title="${esc(d.title || d.id)}"${hidden ? " hidden" : ""}>
  <div class="player">
    <div class="player-top">
      <span class="player-step" data-control="step"></span>
      <span class="player-phase" data-control="phase"></span>
      <span class="player-space"></span>
      <div class="player-buttons">
        <button type="button" id="${prefix}-restart" data-control="restart">Restart</button>
        <button type="button" id="${prefix}-previous" data-control="previous">Previous</button>
        <button type="button" id="${prefix}-play" data-control="play" class="primary">Play</button>
        <button type="button" id="${prefix}-next" data-control="next">Next</button>
      </div>
    </div>
    <p class="player-text" data-control="text" aria-live="polite"></p>
    <p class="player-status" data-control="status"></p>
  </div>
  <div class="scroll">
    <svg class="diagram" viewBox="0 0 ${d.width} ${d.height}" role="img" aria-label="${esc(d.label)}">
      ${markersSvg(prefix)}${drawingSvg(d, { prefix, state: null })}
    </svg>
  </div>
  <script type="application/json">${json}</script>
</div>`;
}

module.exports = { diagramHtml, figureHtml, levelsOf, drawingSvg, markersSvg, calloutLayout, bracketLayout, wrap, PERSON_WIDTH, NUMBER_RADIUS, css, diagramCss, runtime, esc };
