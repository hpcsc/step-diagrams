---
name: step-diagrams
description: Draw an animated, step-by-step diagram of how a mechanism works — a request through a pipeline, a job through a queue, a message between processes, a crash through a supervision tree — as one HTML file built with the step-diagrams library. Use when asked to illustrate, animate, or explain step by step how a system, framework or protocol moves data or control between its parts, or to add such a diagram to an existing step-diagrams page.
---

Draw the diagram with the step-diagrams library. The library is in the plugin that holds this skill, at `${CLAUDE_PLUGIN_ROOT}`. Read `${CLAUDE_PLUGIN_ROOT}/docs/format.md` before you write a diagram, and keep `${CLAUDE_PLUGIN_ROOT}/examples/hello/diagram.json` open as the model. Write the diagram as JSON. In a diagram under `.scratches`, set `"$schema"` to the path of `${CLAUDE_PLUGIN_ROOT}/docs/schema.json`. Leave `"$schema"` out of a diagram that a repository keeps, because that path is only on this machine. Write a JavaScript module instead only when the steps come from a model, as in `${CLAUDE_PLUGIN_ROOT}/examples/elixir-phoenix-runtime/diagrams/oban.js`.

## 1. Get the mechanism right first

A reader believes a diagram more than prose. An arrow that is plausible but wrong does more damage than a missing one.

- Read the code or the documentation that each step depends on. Do not draw a step from memory when you can check it.
- Write down what a reader gets wrong without the picture. That list decides what the steps must show.
- Note each fact that you could not check, and say so in your report.

## 2. Choose the places and the actors

- A **frame** is a place: a node, a process, a browser, a database.
- A **box** is a thing that acts: a callback, a plug, a job, a handler. Give it a `shape` when the kind matters: `cylinder` for a store, `circle` for a state or an event, `person` for a user. A frame that holds the rows of a database is a `cylinder`.
- A **list** shows content that changes: a mailbox, the assigns of a process.
- A **table** shows rows with columns that change: the rows of a database table, the jobs of a queue.
- An **arrow** is a message or a call between two parts.
- A **bracket** joins the parts on one side of it under one label, such as the two ends of a link.
- A **callout** is a note that points at one part in one step. Use it when the step text talks about a part that the reader cannot find at once.

Show the parts that the mechanism depends on, and leave out the rest.

Give colour a meaning. Choose one `color` for each kind of message, such as the audio of a call, and one `tone` for each kind of part, such as the parts of a partner system. Two or three colours are enough. Make the main path `thick`. Name each colour in a `legend` block with `line` and `box` items, so that the reader does not guess.

When a system has more parts than one diagram can show clearly, about 15 boxes, draw a root diagram of its areas. Give each area box `opens` with the path of a closer diagram file. Each level has its own steps.

## 3. Lay it out

- Put every part on a grid. Leave at least 14 units between two boxes that an arrow joins, and 40 units where an arrow needs a label.
- Draw arrows with `M`, `H`, `V` and `L` only.
- Route an arrow around a box. Do not route it through a box.
- Keep box titles short. A title fits when its characters times 7.8 are at most the box width minus 16.

## 4. Write the steps

- One step moves one thing: one message, one callback, one change of state.
- `text` says what happens, in one to three plain sentences. `status` holds one line of counts or a location, when that helps.
- Give each moving message a label with `messages`, for example `{:add, 5}`, when the payload matters to the mechanism. Keep the label to about 12 characters.
- In the step where a part crashes, add `badges: { id: "crash" }` as well as `failed`. For a message that is lost or dropped, add `badges: { arrowId: "lost" }`.
- Use `failed` for a crash or a refusal, `stopped` for a part that no longer runs, `hidden` for a part that does not exist yet, and `optional: true` on an arrow for a message that happens once.
- Remember which fields carry over: `texts`, `lists`, `tables`, `failed`, `stopped`, `hidden` and `filled`. Set `failed: []` to clear it.
- When the steps follow a model, such as jobs in a queue, compute them in the diagram file. Do not copy states by hand.

## 5. Check, build, look

1. Run `node "${CLAUDE_PLUGIN_ROOT}/cli.js" check <file>` until it prints `no problems`.
2. Run `node "${CLAUDE_PLUGIN_ROOT}/cli.js" build <file> -o <out.html>`. Use `--fragment` when the host adds `<html>`, `<head>` and `<body>` itself.
3. Look at the result once. In headless Chrome, add `--force-prefers-reduced-motion`. Without it, a screenshot can catch a box in the middle of its colour change.
4. Fix what the look shows, and check again.
5. For slides or a document, also write an image of each step: `node "${CLAUDE_PLUGIN_ROOT}/cli.js" svg <file> --all --caption -o <folder>`. Leave out `--caption` when the text goes next to the image. Use `png` instead of `svg` for a tool that does not take SVG. For one file that plays all steps, as in a README, use `svg --animated`. For a place that plays a GIF but not an SVG, such as Slack, use `gif`.

## 6. Report

Say where the file is, how many steps it has, what you checked in the source, and what you did not check.
