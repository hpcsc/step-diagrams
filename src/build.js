const fs = require("fs");
const path = require("path");
const { figureHtml, levelsOf, css, runtime, esc } = require("./markup");
const { FONTS_URL } = require("./theme");
const { checkDiagram } = require("./check");

const isDiagram = input => Array.isArray(input.steps) && input.width && input.height;

function loadDiagram(name, dir, who) {
  let file;
  try {
    file = require.resolve(path.resolve(dir, name));
  } catch {
    throw new Error(`${who} names the diagram file "${name}", which is not in ${dir}`);
  }
  return { diagram: require(file), dir: path.dirname(file) };
}

function withLevels(d, dir, trail = []) {
  if (trail.includes(d.id)) throw new Error(`the diagram "${d.id}" opens itself: ${[...trail, d.id].join(" > ")}`);
  const open = part => {
    if (!part.opens) return part;
    const child = typeof part.opens === "string" ? loadDiagram(part.opens, dir, `the part "${part.id}" of "${d.id}"`) : { diagram: part.opens, dir };
    return { ...part, opens: withLevels(child.diagram, child.dir, [...trail, d.id]) };
  };
  const levels = {};
  if (d.boxes) levels.boxes = d.boxes.map(open);
  if (d.frames) levels.frames = d.frames.map(open);
  return { ...d, ...levels };
}

function asPage(input, dir) {
  if (isDiagram(input)) return { title: input.title || input.id, blocks: [{ diagram: withLevels(input, dir), caption: input.caption }] };
  const withDiagram = block => {
    if (!block.diagram) return block;
    const loaded = typeof block.diagram === "string" ? loadDiagram(block.diagram, dir, "a block") : { diagram: block.diagram, dir };
    return { ...block, diagram: withLevels(loaded.diagram, loaded.dir) };
  };
  const page = { ...input };
  if (input.blocks) page.blocks = input.blocks.map(withDiagram);
  if (input.tabs) page.tabs = input.tabs.map(tab => ({ ...tab, blocks: tab.blocks.map(withDiagram) }));
  return page;
}

function legendSwatch(item) {
  if (Array.isArray(item)) return `<span class="swatch ${item[0]}"></span>`;
  const svg = body => `<svg class="diagram" viewBox="0 0 34 18" aria-hidden="true">${body}</svg>`;
  if (item.line !== undefined) {
    const classes = "arrow" + (item.line === "ink" ? "" : ` c-${item.line}`) + (item.thick ? " thick" : "");
    return svg(`<g class="${classes}"><path d="M2 9 H32" class="edge${item.dashed ? " dashed" : ""}"/></g>`);
  }
  if (item.box !== undefined) return svg(`<g class="box tone-${item.box}"><rect x="1" y="2" width="32" height="14" rx="3" class="shape"/></g>`);
  return svg(`<g class="bracket${item.bracket === true ? "" : ` c-${item.bracket}`}"><path d="M2 16 V5 H32 V16"/></g>`);
}

function blockHtml(block, dir) {
  if (block.html !== undefined) return block.html;
  if (block.file) return fs.readFileSync(path.resolve(dir, block.file), "utf8");
  if (block.legend) {
    const items = block.legend.map(item => `\n  <div>${legendSwatch(item)}${Array.isArray(item) ? item[1] : item.text}</div>`).join("");
    return `<div class="legend" aria-label="Legend">${items}\n</div>`;
  }
  if (block.facts) {
    const items = block.facts.map(f => `\n    <li>${f}</li>`).join("");
    return `<section>\n  <h2>${esc(block.title || "Good to know")}</h2>\n  <ul class="facts">${items}\n  </ul>\n</section>`;
  }
  if (block.diagram) {
    const title = block.title ? `\n  <h2>${esc(block.title)}</h2>` : "";
    const caption = block.caption ? `\n    <figcaption>${block.caption}</figcaption>` : "";
    return `<section>${title}\n  <figure>${figureHtml(block.diagram)}${caption}\n  </figure>\n</section>`;
  }
  throw new Error(`a block needs html, file, legend, facts or diagram: ${JSON.stringify(Object.keys(block))}`);
}

const blocksHtml = (blocks, dir) => blocks.map(b => blockHtml(b, dir)).join("\n");

function diagramsOf(input, { dir = process.cwd() } = {}) {
  const page = asPage(input, dir);
  const blocks = page.tabs ? page.tabs.flatMap(t => t.blocks) : page.blocks || [];
  return blocks.filter(b => b.diagram).flatMap(b => levelsOf(b.diagram));
}

function check(input, { dir = process.cwd() } = {}) {
  const diagrams = diagramsOf(input, { dir });
  const ids = diagrams.map(d => d.id);
  const problems = ids.filter((id, i) => ids.indexOf(id) !== i).map(id => `the diagram id "${id}" is used twice on the page`);
  return problems.concat(diagrams.flatMap(checkDiagram));
}

function build(input, { dir = process.cwd(), fragment = false } = {}) {
  const page = asPage(input, dir);
  const header = `<header>\n  <h1>${esc(page.heading || page.title)}</h1>${page.intro ? `\n  <p class="lede">${page.intro}</p>` : ""}\n</header>`;
  let body;
  if (page.tabs) {
    const nav = page.tabs.map((t, i) => `\n  <a href="#${t.id}" role="tab" data-tab="${t.id}" aria-selected="${i === 0}">${esc(t.label)}</a>`).join("");
    const panels = page.tabs.map((t, i) => `<div class="tabpanel" id="tab-${t.id}" role="tabpanel"${i ? " hidden" : ""}>\n${blocksHtml(t.blocks, dir)}\n</div>`).join("\n");
    body = `${header}\n<nav class="tabs" role="tablist" aria-label="Topics">${nav}\n</nav>\n${panels}`;
  } else {
    body = `${header}\n${blocksHtml(page.blocks || [], dir)}`;
  }
  const head = `<title>${esc(page.title)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS_URL}">
<style>
${css}${page.css || ""}
</style>`;
  const main = `<main>\n${body}\n</main>\n<script>\n${runtime}</script>\n`;
  if (fragment) return `${head}\n${main}`;
  return `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n${head}\n</head>\n<body>\n${main}</body>\n</html>\n`;
}

module.exports = { build, check, diagramsOf, isDiagram };
