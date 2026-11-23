const fs = require("fs");
const path = require("path");
const { diagramHtml, css, runtime, esc } = require("./markup");
const { checkDiagram } = require("./check");

const isDiagram = input => Array.isArray(input.steps) && input.width && input.height;

function asPage(input) {
  if (!isDiagram(input)) return input;
  return { title: input.title || input.id, blocks: [{ diagram: input, caption: input.caption }] };
}

function blockHtml(block, dir) {
  if (block.html !== undefined) return block.html;
  if (block.file) return fs.readFileSync(path.resolve(dir, block.file), "utf8");
  if (block.legend) {
    const items = block.legend.map(([kind, text]) => `\n  <div><span class="swatch ${kind}"></span>${text}</div>`).join("");
    return `<div class="legend" aria-label="Legend">${items}\n</div>`;
  }
  if (block.facts) {
    const items = block.facts.map(f => `\n    <li>${f}</li>`).join("");
    return `<section>\n  <h2>${esc(block.title || "Good to know")}</h2>\n  <ul class="facts">${items}\n  </ul>\n</section>`;
  }
  if (block.diagram) {
    const title = block.title ? `\n  <h2>${esc(block.title)}</h2>` : "";
    const caption = block.caption ? `\n    <figcaption>${block.caption}</figcaption>` : "";
    return `<section>${title}\n  <figure>${diagramHtml(block.diagram)}${caption}\n  </figure>\n</section>`;
  }
  throw new Error(`a block needs html, file, legend, facts or diagram: ${JSON.stringify(Object.keys(block))}`);
}

const blocksHtml = (blocks, dir) => blocks.map(b => blockHtml(b, dir)).join("\n");

function diagramsOf(page) {
  const blocks = page.tabs ? page.tabs.flatMap(t => t.blocks) : page.blocks || [];
  return blocks.filter(b => b.diagram).map(b => b.diagram);
}

function check(input) {
  const page = asPage(input);
  const diagrams = diagramsOf(page);
  const ids = diagrams.map(d => d.id);
  const problems = ids.filter((id, i) => ids.indexOf(id) !== i).map(id => `the diagram id "${id}" is used twice on the page`);
  return problems.concat(diagrams.flatMap(checkDiagram));
}

function build(input, { dir = process.cwd(), fragment = false } = {}) {
  const page = asPage(input);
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
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=IBM+Plex+Sans:wght@400;600&display=swap">
<style>
${css}${page.css || ""}
</style>`;
  const main = `<main>\n${body}\n</main>\n<script>\n${runtime}</script>\n`;
  if (fragment) return `${head}\n${main}`;
  return `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n${head}\n</head>\n<body>\n${main}</body>\n</html>\n`;
}

module.exports = { build, check, isDiagram };
