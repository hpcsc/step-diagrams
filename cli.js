#!/usr/bin/env node
const fs = require("fs");
const path = require("path");
const { build, check, diagramsOf } = require("./src/build");
const { stepSvg } = require("./src/svg");
const { svgToPng } = require("./src/png");

const usage = `Usage:
  step-diagrams build <file> [-o <out.html>] [--fragment] [--strict]
  step-diagrams check <file>
  step-diagrams svg <file> (--step <n> | --all) [--diagram <id>] [--theme light|dark] [--caption] [--strict] [-o <folder>]
  step-diagrams png <file> (--step <n> | --all) [--diagram <id>] [--theme light|dark] [--caption] [--scale <n>] [--strict] [-o <folder>]

<file> is a diagram or a page.

build   writes one HTML file that opens on its own. --fragment leaves out <html>, <head> and <body>.
check   prints each problem that it finds, and exits with code 1 when there is one.
svg     writes one SVG file for step <n>, or one for each step. A page holds more than one diagram:
        --diagram writes only the diagram with that id. --caption writes the text of the step under
        the drawing. The files are <folder>/<diagram id>-<step>.svg, in dist/<name of the folder of
        <file>> when there is no -o.
png     writes the same images as PNG files, through headless Chrome. --scale sets the pixels for each
        unit of the drawing, 2 by default. Set CHROME_PATH when the command does not find Chrome.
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

if (!file || !["build", "check", "svg", "png"].includes(command)) fail(usage);

const full = path.resolve(file);
const input = require(full);
const problems = check(input);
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

const defaultOut = path.join("dist", path.basename(path.dirname(full)));

if (command === "build") {
  write(option("-o") || defaultOut + ".html", build(input, { dir: path.dirname(full), fragment: flag("--fragment") }));
  process.exit(0);
}

function chosenDiagrams() {
  const all = diagramsOf(input);
  const id = option("--diagram");
  if (!id) return all;
  const chosen = all.filter(d => d.id === id);
  if (!chosen.length) fail(`no diagram has the id "${id}". The ids are: ${all.map(d => d.id).join(", ")}`);
  return chosen;
}

function stepNumbers(d) {
  if (flag("--all") === flag("--step")) fail("give --step <n> or --all\n\n" + usage);
  return flag("--all") ? d.steps.map((_, i) => i + 1) : [Number(option("--step"))];
}

const fileName = (d, number, extension) => `${d.id}-${String(number).padStart(Math.max(2, String(d.steps.length).length), "0")}.${extension}`;
const options = { theme: option("--theme") || "light", caption: flag("--caption") };
const scale = Number(option("--scale") || 2);
if (!(scale > 0)) fail("--scale must be a number above 0");
const folder = option("-o") || defaultOut;
const CHROME_PROCESSES = 4;

const images = {
  svg: async (d, number) => stepSvg(d, number, options),
  png: async (d, number) => svgToPng(stepSvg(d, number, options), { scale }),
};

async function eachLimited(items, limit, work) {
  const waiting = items.slice();
  const worker = async () => {
    while (waiting.length) await work(waiting.shift());
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

async function writeImages() {
  const jobs = chosenDiagrams().flatMap(d => stepNumbers(d).map(number => ({ d, number })));
  await eachLimited(jobs, CHROME_PROCESSES, async ({ d, number }) => {
    write(path.join(folder, fileName(d, number, command)), await images[command](d, number));
  });
}

writeImages().catch(e => fail(e.message));
