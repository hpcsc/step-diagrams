# step-diagrams

Diagrams that play step by step. You write a diagram as plain data: boxes, frames, arrows and a list of steps. The library builds one HTML file that opens in any browser. Each step lights the active boxes, moves a dot along the active arrows, and changes the texts that you name.

Use it to show how a mechanism works over time: a request through a pipeline, a job through a queue, a crash through a supervision tree.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/dark/hello.svg">
  <img src="docs/images/hello.svg" alt="The hello example plays its 4 steps: the browser sends a request, the server reads a row from the database, the response goes back, and in another request the database refuses the query.">
</picture>

This image is [`examples/hello/diagram.json`](examples/hello/diagram.json), written with `svg --animated --caption`. `npm run images` writes the README images again.

The library needs Node 18 or later. It has no npm dependencies. The `png` and `gif` commands also need Chrome or Chromium, and `gif` needs ffmpeg. In this repository, `mise install` installs the ffmpeg version that `mise.toml` names.

## Quick start

1. Copy `examples/hello/diagram.json` and change it.
2. Check it:

   ```sh
   node cli.js check my-diagram.json
   ```

3. Build it:

   ```sh
   node cli.js build my-diagram.json -o my-diagram.html
   ```

4. Open `my-diagram.html` in a browser. Play, Previous and Next move through the steps.

## A diagram

```json
{
  "id": "hello",
  "width": 760,
  "height": 230,
  "label": "A browser sends a request to a server, and the response goes back.",
  "boxes": [
    { "id": "browser", "x": 30, "y": 90, "w": 160, "title": "Browser", "sub": "GET /users/1" },
    { "id": "server", "x": 290, "y": 90, "w": 180, "title": "Server", "sub": "waits", "subId": "server-status" }
  ],
  "arrows": [{ "id": "request", "path": "M190 106 H290" }],
  "steps": [
    { "phase": "Request", "text": "The browser sends GET /users/1.", "active": ["request", "browser"], "texts": { "server-status": "gets the request" } }
  ]
}
```

- You place each part with coordinates in the `viewBox` of the drawing.
- A box or a frame can have a `shape`: a `cylinder` for a store, a `circle` for a state, or a `person` for a user.
- `active` names the boxes, frames and arrows of one step. An active arrow carries a moving dot.
- `messages` gives an active arrow a short label, such as `GET /users/1`. The label moves in place of the dot, so the reader sees what moves.
- `texts`, `lists` and `tables` change the content of the parts that you named with an id.
- `badges` marks a box that crashes in this step, or a message that is lost.
- A callout is a note with a line to one part. It shows in the steps that name it in `active`.
- `failed`, `stopped`, `hidden` and `filled` change how a part looks. These four, `texts`, `lists` and `tables` carry over to the next steps until a step changes them.

[`docs/format.md`](docs/format.md) describes every field.

A diagram file is JSON, or a JavaScript module that exports the same object. Write JSON when you can. Any language or tool can write it, and loading it runs no code. Write a module when the steps come from a model, as in the Oban example, or when you want comments and helper functions. The library runs a module as code when it loads it, so load only modules that you trust.

For a JSON file, set `"$schema"` to the path of [`docs/schema.json`](docs/schema.json), as the hello example does. Your editor then completes the field names and marks a misspelled field.

## A page

A page holds one or more diagrams, with HTML around them. A page can also have tabs.

```json
{
  "title": "Elixir and Phoenix Runtime",
  "intro": "The parts of a Phoenix app that run on each node.",
  "tabs": [
    { "id": "oban", "label": "Oban", "blocks": [{ "diagram": "diagrams/oban.js", "title": "One deployment", "caption": "…" }] }
  ]
}
```

A diagram block names the diagram file by its path, relative to the page file. A JavaScript page can also put the diagram object itself in the block.

A block is one of:
- a diagram
- a fixed piece of HTML, inline or from a file
- a legend
- a list of facts

When the page opens, the first diagram plays. On a page with tabs, the first diagram of the open tab plays, and a change of tab pauses the others.

## The command line

```sh
node cli.js build <file> [-o out.html] [--fragment] [--strict]
node cli.js check <file>
node cli.js svg <file> (--step <n> | --all | --animated) [--diagram <id>] [--theme light|dark] [--caption] [--seconds <n>] [--strict] [-o folder]
node cli.js png <file> (--step <n> | --all) [--diagram <id>] [--theme light|dark] [--caption] [--scale <n>] [--strict] [-o folder]
node cli.js gif <file> [--diagram <id>] [--theme light|dark] [--caption] [--seconds <n>] [--scale <n>] [--strict] [-o folder]
```

`<file>` is a diagram or a page, as a `.json` file or a JavaScript module.

- `build` writes one HTML file that opens on its own.
- `--fragment` leaves out `<html>`, `<head>` and `<body>`, for a host that adds them.
- `--strict` stops the command when the check finds a problem.
- `check` prints each problem and exits with code 1 when it finds one.
- `svg`, `png` and `gif` write images for slides, documents and chat. See the next section.

## Images for slides and documents

`svg` writes one SVG file for each step. Each file shows the drawing in the state of its step, and needs no script.

```sh
node cli.js svg examples/hello/diagram.json --all --caption -o images
```

- `--step 3` writes step 3 only. `--all` writes every step.
- A page holds more than one diagram, and `svg` writes the steps of each one. `--diagram <id>` writes only that diagram.
- `--caption` writes the step number, the phase, the text and the status under the drawing. Without it, the image holds the drawing only, and the text can go in the document or in the notes of the slide.
- `--theme dark` uses the dark colours. The default is `light`.
- The files are `<folder>/<diagram id>-<step>.svg`, for example `images/hello-03.svg`. Without `-o`, the folder is `dist/<name of the folder of the file>`.

A still image has no moving dot. The arrowhead at the end where the message arrives has the accent colour, so the direction stays clear, also for an arrow that a step runs backwards.

`--animated` writes one SVG file for each diagram, `<folder>/<diagram id>.svg`, that shows the steps one after the other and starts again after the last one. Each step shows for 5.6 seconds, as in the player, and `--seconds <n>` changes that. The dots move along the active arrows. A browser plays the file also in an `<img>` tag, for example in a README on GitHub. The file has no Pause, Previous or Next, and a tool that cannot run CSS animations shows only the first step.

`png` writes the same images as PNG files, for tools that do not take SVG. It opens each SVG in headless Chrome and saves a screenshot, four at a time. `--scale` sets the pixels for each unit of the drawing: the default 2 gives an image 2000 pixels wide for a drawing 1000 units wide. The command finds Chrome or Chromium in the usual places. Set `CHROME_PATH` to use another program file.

`gif` writes one animated GIF for each diagram, `<folder>/<diagram id>.gif`, for places that play a GIF but not an SVG, such as Slack or a slide. It makes the PNG of each step first, and then ffmpeg joins them with one palette for all steps. `--seconds` and `--scale` work as above, so the Oban example with captions gives a GIF of 2000 × 1800 pixels and about 700 KB. A GIF has no moving dots. Set `FFMPEG_PATH` when the command does not find ffmpeg.

The SVG loads IBM Plex from Google Fonts when it opens in a browser on its own. In an `<img>` tag, and in tools that cannot load fonts from the internet, it uses the fallback fonts, so a text can be a little wider.

## What the check finds

- an id that two parts share
- a step that names a part that does not exist
- a step without text
- a box or frame outside the drawing
- two boxes that overlap
- a title or a text too long for its box, also for the values that the steps set, and a cell too long for its column
- a table row with more cells than the table has columns
- an arrow that crosses a box, a solid panel, a fixed text or a frame label, when it does not start or end there
- a message on an arrow that is not active in its step
- a message label that covers a fixed text, a frame label or an arrow label, when it stays at the middle of its arrow in a still image

The text widths are estimates. A title that the check accepts can still be a few pixels too long, so look at the result once.

## Use from code

```js
const { build, check, stepSvg, animatedSvg, svgToPng, svgsToPngs, pngsToGif } = require("step-diagrams");
const html = build(require("./page.json"), { dir: __dirname });
const svg = stepSvg(require("./diagram.json"), 3, { theme: "light", caption: true });
const png = await svgToPng(svg, { scale: 2 });
const animated = animatedSvg(require("./diagram.json"), { seconds: 4 });
const gif = await pngsToGif(await svgsToPngs([svg, svg]), { seconds: 4 });
```

`dir` is the folder that the paths in a page start from: the diagram files and the `file` blocks. `check` takes the same `dir`.

## Use with Claude

[`skill/step-diagrams/SKILL.md`](skill/step-diagrams/SKILL.md) tells Claude when to draw a step diagram and how. To install it, link the folder into your skills folder:

```sh
ln -s "$PWD/skill/step-diagrams" ~/.claude/skills/step-diagrams
```

## Examples

| Folder | What it shows |
|---|---|
| `examples/hello` | the smallest useful diagram, in JSON |
| `examples/job-lifecycle` | the states of one Oban job row, in JSON: circles for the states, a cylinder for the table, a person for the operator, with message labels and crash badges |
| `examples/elixir-phoenix-runtime` | ten tabs: Oban, LiveView, supervision, GenServer, the Ecto pool, config, tasks, telemetry, Plug and LiveComponents |

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/dark/job-lifecycle.svg">
  <img src="docs/images/job-lifecycle.svg" alt="The job lifecycle example plays its 12 steps: one Oban job row fails three times, goes through retryable and discarded, and completes after an operator retries it.">
</picture>

The image above is `examples/job-lifecycle`, written with `svg --animated --caption --seconds 5`.

`npm run examples` builds all three into `dist/`. `npm test` runs the tests.

The Oban and LiveView diagrams compute their steps in code, from a model of jobs or of page states. The output is still plain step data, so a diagram file can be data, code, or both.
