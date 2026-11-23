#!/usr/bin/env node
const fs = require("fs");
const path = require("path");
const { build, check } = require("./src/build");

const usage = `Usage:
  step-diagrams build <page-or-diagram.js> [-o <out.html>] [--fragment] [--strict]
  step-diagrams check <page-or-diagram.js>

build   writes one HTML file that opens on its own. --fragment leaves out <html>, <head> and <body>.
        --strict stops the build when the check finds a problem.
check   prints each problem that it finds, and exits with code 1 when there is one.`;

const [command, file, ...rest] = process.argv.slice(2);
if (!command || !file || !["build", "check"].includes(command)) {
  console.error(usage);
  process.exit(2);
}

const full = path.resolve(file);
const input = require(full);
const problems = check(input);
for (const p of problems) console.error((command === "check" ? "problem: " : "warning: ") + p);

if (command === "check") {
  console.log(problems.length ? `${problems.length} problem(s)` : "no problems");
  process.exit(problems.length ? 1 : 0);
}

if (problems.length && rest.includes("--strict")) process.exit(1);
const outIndex = rest.indexOf("-o");
const out = outIndex >= 0 ? rest[outIndex + 1] : path.join("dist", path.basename(path.dirname(full)) + ".html");
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
fs.writeFileSync(out, build(input, { dir: path.dirname(full), fragment: rest.includes("--fragment") }));
console.log(`wrote ${out}`);
