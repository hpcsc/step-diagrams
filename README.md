# step-diagrams

Diagrams that play step by step. You write a diagram as plain data: boxes, arrows and a list of steps. Each step lights the parts that act, moves a labelled dot along each message, and changes the texts, lists and tables that you name.

Use it to show how a mechanism works over time: a request through a pipeline, a job through a queue, a crash through a supervision tree. One file gives a web page with a player, images for slides and documents, an animated SVG for a README, or a GIF for chat.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/dark/job-lifecycle.svg">
  <img src="docs/images/job-lifecycle.svg" alt="The job lifecycle example plays its 12 steps: one Oban job row fails three times, goes through retryable and discarded, and completes after an operator retries it.">
</picture>

This image is [`examples/job-lifecycle/diagram.json`](examples/job-lifecycle/diagram.json), written with `svg --animated --caption`.

## Install

```sh
git clone https://github.com/hpcsc/step-diagrams.git
cd step-diagrams
```

You need Node 18 or later. The library has no npm dependencies. Two commands need more:

- `png` and `gif` need Chrome or Chromium.
- `gif` needs ffmpeg. In this repository, `mise install` installs it.

## Quick start

1. Write `my-diagram.json`:

   ```json
   {
     "$schema": "docs/schema.json",
     "id": "hello",
     "width": 760,
     "height": 230,
     "label": "A browser sends a request to a server.",
     "boxes": [
       { "id": "browser", "x": 30, "y": 90, "w": 160, "title": "Browser" },
       { "id": "server", "x": 290, "y": 90, "w": 180, "title": "Server", "sub": "waits", "subId": "status" }
     ],
     "arrows": [{ "id": "request", "path": "M190 114 H290" }],
     "steps": [
       { "phase": "Request", "text": "The browser sends GET /users/1.", "active": ["request", "browser"], "messages": { "request": "GET /users/1" }, "texts": { "status": "gets the request" } }
     ]
   }
   ```

   With `$schema`, your editor completes the field names and marks a misspelled field.

2. Check it, and fix each problem that the check prints:

   ```sh
   node cli.js check my-diagram.json
   ```

3. Build a page, and open it in a browser. Play, Previous and Next move through the steps.

   ```sh
   node cli.js build my-diagram.json -o my-diagram.html
   ```

<details>
<summary>The result: <code>examples/hello</code>, a larger version of this diagram</summary>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/dark/hello.svg">
  <img src="docs/images/hello.svg" alt="The hello example plays its 4 steps: the browser sends a request, the server reads a row from the database, the response goes back, and in another request the database refuses the query.">
</picture>

</details>

## How a diagram works

A diagram is a drawing and a list of steps. You place each part with coordinates in the `viewBox` of the drawing.

| Part | What it is |
|---|---|
| `boxes` | A part that acts: a callback, a job, a plug. A box can be a `cylinder`, a `circle` or a `person`, and can have a `tone`. |
| `frames` | A rectangle that holds or groups parts: a node, a process, a browser. A frame can be a `cylinder`. |
| `arrows` | A message or a call between two parts. An arrow can have a `color`, be `thick`, and carry a `number`. |
| `brackets` | A line with a label that joins the parts on one side of it, such as the two ends of a link |
| `texts`, `lists`, `tables` | Fixed text, and content that the steps change |
| `callouts` | A note that points at one part, in the steps that make it active |

A colour gives a part its meaning: `slate`, `red`, `green`, `amber`, `violet` or `grey`, each with a light and a dark value. Use one colour for one kind of message or part, and name each one in a legend.

A box or a frame can also open a closer diagram with `opens`: a level, with its own steps. A path of links above the player leads back up. [`examples/levels`](examples/levels/diagram.json) opens the other examples this way.

| A step field | What it does | Carries over |
|---|---|---|
| `text`, `phase`, `status` | Says what happens, above the drawing | no |
| `active` | Lights parts. An active arrow moves a dot. | no |
| `messages` | Puts a label on the dot of an active arrow | no |
| `badges` | Marks a crash on a box, or a lost message on an arrow | no |
| `texts`, `lists`, `tables` | Change the content of a part | yes |
| `failed`, `stopped`, `hidden`, `filled` | Change how a part looks | yes |

A field that carries over keeps its value until a later step sets it again. [`docs/format.md`](docs/format.md) describes every field.

## Outputs

| Command | What it writes | Use it for |
|---|---|---|
| `build` | One HTML page with a player | A web page, or a page with many diagrams in tabs |
| `svg --all` | One SVG image for each step | Slides and documents |
| `svg --animated` | One SVG that plays every step | A README, or any page that shows images |
| `png --all` | One PNG image for each step | Tools that do not take SVG |
| `gif` | One animated GIF | Slack, and slides that play a GIF |

`--step <n>` writes one step instead of all, `--caption` puts the text of each step under the image, and `--theme dark` uses the dark colours. [`docs/cli.md`](docs/cli.md) describes every command and option.

<details>
<summary>Pages: more than one diagram, and tabs</summary>

A page holds one or more diagrams, with HTML around them:

```json
{
  "title": "Elixir and Phoenix Runtime",
  "intro": "The parts of a Phoenix app that run on each node.",
  "tabs": [
    { "id": "oban", "label": "Oban", "blocks": [{ "diagram": "diagrams/oban.js", "title": "One deployment", "caption": "…" }] }
  ]
}
```

A block is a diagram, fixed HTML, a legend or a list of facts. A diagram block names its file relative to the page file. When the page opens, the first diagram plays. On a page with tabs, the first diagram of the open tab plays. [`docs/format.md`](docs/format.md#page) describes every block.

</details>

<details>
<summary>JSON or JavaScript</summary>

A diagram or a page is a `.json` file, or a JavaScript module that exports the same object.

Write JSON when you can. Any language or tool can write it, and loading it runs no code. Write a module when the steps come from a model, as in [`oban.js`](examples/elixir-phoenix-runtime/diagrams/oban.js), or when you want comments and helper functions. The library runs a module as code when it loads it, so load only modules that you trust.

</details>

<details>
<summary>Use from code</summary>

Install the library from your clone with `npm install <path to the clone>`. Then:

```js
const { build, check, stepSvg, animatedSvg, svgToPng, svgsToPngs, pngsToGif } = require("step-diagrams");

const html = build(require("./page.json"), { dir: __dirname });
const svg = stepSvg(require("./diagram.json"), 3, { theme: "light", caption: true });
const animated = animatedSvg(require("./diagram.json"), { seconds: 4 });
const png = await svgToPng(svg, { scale: 2 });
const gif = await pngsToGif(await svgsToPngs([svg, svg]), { seconds: 4 });
```

`dir` is the folder that the paths in a page start from: the diagram files and the `file` blocks. `check` takes the same `dir`. The command `npx step-diagrams` also works in that project.

</details>

## Use with Claude

This repository is also a Claude Code plugin. Its skill, [`skills/step-diagrams/SKILL.md`](skills/step-diagrams/SKILL.md), tells Claude when to draw a step diagram and how. The skill runs `cli.js` from the folder of the plugin, so you do not clone the repository by hand. Install the plugin from the marketplace in [hpcsc/claude-plugins](https://github.com/hpcsc/claude-plugins): its README gives the steps.

To try a change to the skill before you push it, start Claude Code with your clone as the plugin, for one session only:

```sh
claude --plugin-dir <path to the clone>
```

## Examples

| Folder | What it shows |
|---|---|
| [`examples/hello`](examples/hello/diagram.json) | The smallest useful diagram, in JSON |
| [`examples/levels`](examples/levels/diagram.json) | A small system whose boxes open three closer diagrams: one request, Oban on two nodes, and the life of a job |
| [`examples/job-lifecycle`](examples/job-lifecycle/diagram.json) | The states of one Oban job row, in JSON: circles, a cylinder and a person, with message labels and crash badges |
| [`examples/elixir-phoenix-runtime`](examples/elixir-phoenix-runtime/page.js) | A page with ten tabs: Oban, LiveView, supervision, GenServer, the Ecto pool, config, tasks, telemetry, Plug and LiveComponents |

<details>
<summary>Development</summary>

| Command | What it does |
|---|---|
| `npm test` | Runs the tests. The PNG and GIF tests skip when Chrome or ffmpeg is missing. |
| `npm run examples` | Builds the example pages into `dist/` |
| `npm run images` | Writes the README images in `docs/images` from the examples |
| `mise install` | Installs the ffmpeg version that `mise.toml` names |

The CI runs on each push to `main`, with Node 18, 24 and 26. It runs the tests, builds the examples, and fails when the README images differ from what `npm run images` writes. Run `npm run images` after a change to an example or to the styles.

</details>
