#!/usr/bin/env node
const fs = require("fs");
const path = require("path");
const { build, check, diagramsOf } = require("./src/build");
const { stepSvg, animatedSvg, STEP_SECONDS } = require("./src/svg");
const { svgsToPngs } = require("./src/png");
const { pngsToGif } = require("./src/gif");

const usage = `Usage:
  step-diagrams build <file> [-o <out.html>] [--fragment] [--strict]
  step-diagrams check <file>
  step-diagrams svg <file> (--step <n> | --all | --animated) [--diagram <id>] [--theme light|dark] [--caption] [--seconds <n>] [--strict] [-o <folder>]
  step-diagrams png <file> (--step <n> | --all) [--diagram <id>] [--theme light|dark] [--caption] [--scale <n>] [--strict] [-o <folder>]
  step-diagrams gif <file> [--diagram <id>] [--theme light|dark] [--caption] [--seconds <n>] [--scale <n>] [--strict] [-o <folder>]

<file> is a diagram or a page: a .json file, or a JavaScript module that exports the same object.

build   writes one HTML file that opens on its own. --fragment leaves out <html>, <head> and <body>.
check   prints each problem that it finds, and exits with code 1 when there is one.
svg     writes one SVG file for step <n>, or one for each step. A page holds more than one diagram:
        --diagram writes only the diagram with that id. --caption writes the text of the step under
        the drawing. The files are <folder>/<diagram id>-<step>.svg, in dist/<name of the folder of
        <file>> when there is no -o. --animated writes one file, <folder>/<diagram id>.svg, that shows
        the steps one after the other, --seconds <n> each (5.6 by default).
png     writes the same images as PNG files, through headless Chrome. --scale sets the pixels for each
        unit of the drawing, 2 by default. Set CHROME_PATH when the command does not find Chrome.
gif     writes one animated GIF for each diagram, <folder>/<diagram id>.gif, with every step for
        --seconds <n>. It makes the PNG files first, then joins them with ffmpeg. Set FFMPEG_PATH when
        the command does not find ffmpeg.
--strict stops when the check finds a problem.`;

const [command, file, ...rest] = process.argv.slice(2);
const option = name => {
  const i = rest.indexOf(name);
  return i >= 0 ? rest[i + 1] : undefined;
};
const flag = name => rest.includes(name);

function fail(message) {
  console.error(message);
  process.exit(2);
}

if (!file || !["build", "check", "svg", "png", "gif"].includes(command)) fail(usage);

const full = path.resolve(file);
const dir = path.dirname(full);
const input = require(full);
let problems;
try {
  problems = check(input, { dir });
} catch (e) {
  fail(e.message);
}
for (const p of problems) console.error((command === "check" ? "problem: " : "warning: ") + p);

if (command === "check") {
  console.log(problems.length ? `${problems.length} problem(s)` : "no problems");
  process.exit(problems.length ? 1 : 0);
}
if (problems.length && flag("--strict")) process.exit(1);

function write(out, content) {
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, content);
  console.log(`wrote ${out}`);
}

const defaultOut = path.join("dist", path.basename(dir));

if (command === "build") {
  write(option("-o") || defaultOut + ".html", build(input, { dir, fragment: flag("--fragment") }));
  process.exit(0);
}

function chosenDiagrams() {
  const all = diagramsOf(input, { dir });
  const id = option("--diagram");
  if (!id) return all;
  const chosen = all.filter(d => d.id === id);
  if (!chosen.length) fail(`no diagram has the id "${id}". The ids are: ${all.map(d => d.id).join(", ")}`);
  return chosen;
}

const MODES = { svg: ["--step", "--all", "--animated"], png: ["--step", "--all"], gif: [] };
const given = ["--step", "--all", "--animated"].filter(flag);
if (command === "gif" && given.length) fail(`a GIF always holds every step: leave out ${given.join(", ")}`);
if (command !== "gif" && (given.length !== 1 || !MODES[command].includes(given[0]))) fail(`give one of ${MODES[command].join(", ")}\n\n${usage}`);

const allSteps = d => d.steps.map((_, i) => i + 1);
const stepNumbers = d => (flag("--step") ? [Number(option("--step"))] : allSteps(d));

const fileName = (d, number, extension) => `${d.id}-${String(number).padStart(Math.max(2, String(d.steps.length).length), "0")}.${extension}`;
const options = { theme: option("--theme") || "light", caption: flag("--caption") };
const seconds = Number(option("--seconds") || STEP_SECONDS);
const scale = Number(option("--scale") || 2);
if (!(scale > 0)) fail("--scale must be a number above 0");
const folder = option("-o") || defaultOut;

async function imagesOf(d) {
  if (flag("--animated")) return [[`${d.id}.svg`, animatedSvg(d, { ...options, seconds })]];
  const numbers = stepNumbers(d);
  const svgs = numbers.map(number => stepSvg(d, number, options));
  if (command === "svg") return numbers.map((number, i) => [fileName(d, number, "svg"), svgs[i]]);
  const pngs = await svgsToPngs(svgs, { scale });
  if (command === "png") return numbers.map((number, i) => [fileName(d, number, "png"), pngs[i]]);
  return [[`${d.id}.gif`, await pngsToGif(pngs, { seconds })]];
}

function warnAboutLevels(diagrams) {
  for (const d of diagrams) {
    const opened = [...(d.boxes || []), ...(d.frames || [])].filter(part => part.opens && typeof part.opens === "object").map(part => part.opens.id);
    if (!opened.length) continue;
    console.error(`warning: the diagram "${d.id}" opens other diagrams: ${[...new Set(opened)].join(", ")}. ${command} writes each one as separate files, and the images show no + mark and no way from one level to another. Only build makes a page that connects the levels.`);
  }
}

async function writeImages() {
  const diagrams = chosenDiagrams();
  warnAboutLevels(diagrams);
  for (const d of diagrams) {
    for (const [name, content] of await imagesOf(d)) write(path.join(folder, name), content);
  }
}

writeImages().catch(e => fail(e.message));
