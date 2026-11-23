const fs = require("fs");
const path = require("path");

const { esc, stepStates, partState, listItemsSvg, dotSvg } = require("./steps");
const { tokensCss } = require("./theme");

const readSource = name => fs.readFileSync(path.join(__dirname, name), "utf8");
const diagramCss = readSource("diagram.css");
const css = tokensCss + readSource("page.css") + diagramCss;
const runtime = [esc, stepStates, partState, listItemsSvg, dotSvg].map(f => f.toString()).join("\n\n") + "\n\n" + readSource("runtime.js");

function frameHtml(f) {
  const id = f.id ? ` data-id="${esc(f.id)}"` : "";
  const label = f.label ? `\n      <text x="${f.x + 14}" y="${f.y + 20}" class="t-label" style="font-size:12px"${id}>${esc(f.label)}</text>` : "";
  return `\n      <rect x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" rx="${f.rx ?? 10}" class="${f.style || "panel"}"${id}/>${label}`;
}

function boxHtml(b) {
  const h = b.h || 48, hasSub = b.sub !== undefined || b.subId;
  const classes = ["box", b.style].filter(Boolean).join(" ");
  const tx = b.center ? b.x + b.w / 2 : b.x + 10;
  const anchor = b.center ? ' text-anchor="middle"' : "";
  const titleY = b.center ? (hasSub ? b.y + h / 2 - 3 : b.y + h / 2 + 4) : (hasSub ? b.y + 20 : b.y + h / 2 + 4);
  const subY = b.center ? b.y + h / 2 + 13 : b.y + 37;
  const dyn = (id, value) => (id ? ` data-id="${esc(id)}" data-text="${esc(id)}" data-value="${esc(value)}"` : "");
  const title = `<text x="${tx}" y="${titleY}" class="box-title"${anchor}${dyn(b.titleId, b.title)}>${esc(b.title)}</text>`;
  const sub = hasSub ? `<text x="${tx}" y="${subY}" class="box-sub"${anchor}${dyn(b.subId, b.sub)}>${esc(b.sub)}</text>` : "";
  return `\n      <g class="${classes}" data-id="${esc(b.id)}"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${h}" rx="7"/>${title}${sub}</g>`;
}

function textHtml(t) {
  const anchor = t.anchor ? ` text-anchor="${t.anchor}"` : "";
  const place = t.rotate ? `transform="translate(${t.x} ${t.y}) rotate(${t.rotate})"` : `x="${t.x}" y="${t.y}"`;
  const dyn = t.id ? ` data-id="${esc(t.id)}" data-text="${esc(t.id)}" data-value="${esc(t.value)}"` : "";
  return `\n      <text ${place} class="t-${t.style || "small"}"${anchor}${dyn}>${esc(t.value)}</text>`;
}

function listHtml(l) {
  return `\n      <g data-id="${esc(l.id)}" data-list="${esc(l.id)}" data-x="${l.x}" data-y="${l.y}" data-gap="${l.gap || 18}" data-style="${l.style || "list"}" data-empty="${esc(l.empty)}"></g>`;
}

function arrowHtml(a, prefix) {
  const marker = `url(#${prefix}-head)`;
  const labels = (a.labels || []).map(l => {
    const anchor = l.anchor ? ` text-anchor="${l.anchor}"` : "";
    const dyn = l.id ? ` data-id="${esc(l.id)}" data-text="${esc(l.id)}" data-value="${esc(l.text)}"` : "";
    return `<text x="${l.x}" y="${l.y}"${anchor}${dyn}>${esc(l.text)}</text>`;
  }).join("");
  const optional = a.optional ? ' data-optional="true" hidden' : "";
  return `\n      <g class="arrow" data-id="${esc(a.id)}" data-arrow${optional}><path d="${a.path}" class="edge${a.dashed ? " dashed" : ""}" marker-end="${marker}"${a.both ? ` marker-start="${marker}"` : ""}/>${labels}<g class="dots"></g></g>`;
}

function diagramHtml(d) {
  const prefix = "d-" + d.id;
  const marker = (name, cls) => `<marker id="${prefix}-${name}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="${cls}"/></marker>`;
  const json = JSON.stringify(d.steps).replace(/</g, "\\u003c");
  return `
<div class="diagram-player" id="${prefix}" data-diagram>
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
      <defs>${marker("head", "head")}${marker("head-active", "head-active")}</defs>${(d.frames || []).map(frameHtml).join("")}${(d.boxes || []).map(boxHtml).join("")}${(d.texts || []).map(textHtml).join("")}${(d.lists || []).map(listHtml).join("")}${(d.arrows || []).map(a => arrowHtml(a, prefix)).join("")}
    </svg>
  </div>
  <script type="application/json">${json}</script>
</div>`;
}

module.exports = { diagramHtml, css, diagramCss, runtime, esc };
