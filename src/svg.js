const fs = require("fs");
const path = require("path");
const { esc, stepStates } = require("./steps");
const { drawingSvg, markersSvg, diagramCss } = require("./markup");
const { FONTS_URL, COLORS, resolveTokens } = require("./theme");

const captionCss = fs.readFileSync(path.join(__dirname, "caption.css"), "utf8");
const CAPTION_TEXT_WIDTH = 7.5;
const STEP_SECONDS = 5.6;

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

function captionSvg(d, state, number, total, top) {
  const x = 24;
  const phase = state.phase ? `<tspan dx="14" class="caption-phase${state.warning ? " warning" : ""}">${esc(state.phase.toUpperCase())}</tspan>` : "";
  const parts = [`<line x1="${x}" y1="${top + 8}" x2="${d.width - x}" y2="${top + 8}" class="rule"/>`, `<text x="${x}" y="${top + 36}" class="caption-step">Step ${number} of ${total}${phase}</text>`];
  let y = top + 36;
  for (const line of wrap(state.text, Math.floor((d.width - 2 * x) / CAPTION_TEXT_WIDTH))) {
    y += 24;
    parts.push(`<text x="${x}" y="${y}" class="caption-text">${esc(line)}</text>`);
  }
  if (state.status) {
    y += 24;
    parts.push(`<text x="${x}" y="${y}" class="caption-status">${esc(state.status)}</text>`);
  }
  return { svg: parts.join("\n"), height: y + 24 - top };
}

function svgDocument({ width, height, label, theme, css = "", body }) {
  if (!COLORS[theme]) throw new Error(`the theme "${theme}" does not exist: use ${Object.keys(COLORS).join(" or ")}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" class="diagram" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(label)}">
<style><![CDATA[
@import url("${FONTS_URL}");
${resolveTokens(diagramCss + captionCss, theme)}${css}
]]></style>
<rect width="100%" height="100%" fill="${COLORS[theme].bg}"/>
${body}
</svg>
`;
}

function captionsHeight(d, states) {
  return Math.max(...states.map((state, i) => captionSvg(d, state, i + 1, states.length, d.height).height));
}

function stepView(d, state, dots) {
  return { prefix: "d-" + d.id, state, dots };
}

function checkStepNumber(d, states, number) {
  if (!Number.isInteger(number) || number < 1 || number > states.length) {
    throw new Error(`${d.id} has no step ${number}: its steps are 1 to ${states.length}`);
  }
}

function stepSvg(d, number, { theme = "light", caption = false } = {}) {
  const states = stepStates(d.steps);
  checkStepNumber(d, states, number);
  const state = states[number - 1];
  const view = stepView(d, state, false);
  const below = caption ? captionSvg(d, state, number, states.length, d.height) : null;
  return svgDocument({
    width: d.width,
    height: d.height + (below ? captionsHeight(d, states) : 0),
    label: `${d.label} Step ${number} of ${states.length}: ${state.text}`,
    theme,
    body: `${markersSvg(view.prefix)}${drawingSvg(d, view)}${below ? "\n" + below.svg : ""}`,
  });
}

function animatedSvg(d, { theme = "light", caption = false, seconds = STEP_SECONDS } = {}) {
  if (!(seconds > 0)) throw new Error("the seconds for each step must be a number above 0");
  const states = stepStates(d.steps);
  const captions = caption ? states.map((state, i) => captionSvg(d, state, i + 1, states.length, d.height)) : [];
  const prefix = "d-" + d.id;
  const steps = states.map((state, i) => {
    const classes = i === 0 ? "step first" : "step";
    const below = caption ? "\n" + captions[i].svg : "";
    return `<g class="${classes}" style="animation-delay: ${+(i * seconds).toFixed(3)}s">${drawingSvg(d, stepView(d, state, true))}${below}\n</g>`;
  });
  const css = `.step { visibility: hidden; animation: show-step ${+(states.length * seconds).toFixed(3)}s linear infinite; }
.step.first { visibility: visible; }
@keyframes show-step { 0% { visibility: visible; } ${+(100 / states.length).toFixed(4)}% { visibility: hidden; } 100% { visibility: hidden; } }
`;
  return svgDocument({
    width: d.width,
    height: d.height + (caption ? captionsHeight(d, states) : 0),
    label: `${d.label} The image shows the ${states.length} steps in turn, ${seconds} s each.`,
    theme,
    css,
    body: markersSvg(prefix) + steps.join("\n"),
  });
}

module.exports = { stepSvg, animatedSvg, wrap, STEP_SECONDS };
