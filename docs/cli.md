# The command line

```sh
node cli.js <command> <file> [options]
```

`<file>` is a diagram or a page: a `.json` file, or a JavaScript module that exports the same object. [`format.md`](format.md) describes both.

In a project that installs the library, the command is `npx step-diagrams` instead of `node cli.js`.

| Command | What it writes |
|---|---|
| [`check`](#check) | Nothing. It prints each problem in the file. |
| [`build`](#build) | One HTML page with a player for each diagram |
| [`svg`](#svg) | One SVG image for each step, or one animated SVG |
| [`png`](#png) | One PNG image for each step |
| [`gif`](#gif) | One animated GIF |

Every command except `check` runs the check first, and prints each problem as a warning. With `--strict`, the command writes nothing when the check finds a problem, and exits with code 1.

## check

```sh
node cli.js check <file>
```

The command prints each problem, and exits with code 1 when it finds one. It finds:

- an id that two parts share
- a step that names a part that does not exist, and a step without text
- a box, a frame, a table or a callout outside the drawing
- two boxes that overlap
- a title or a text too long for its box, also for the values that the steps set, and a cell too long for its column
- a table row with more cells than the table has columns
- an arrow that crosses a box, a solid panel, a fixed text or a frame label, when it does not start or end there
- a message on an arrow that is not active in its step
- a message label that covers a fixed text, a frame label or an arrow label, when it stays at the middle of its arrow in a still image
- a badge of the wrong kind for its part

The text widths are estimates. A title that the check accepts can still be a few pixels too long, so look at the result once.

## build

```sh
node cli.js build <file> [-o <out.html>] [--fragment] [--strict]
```

| Option | Meaning |
|---|---|
| `-o <out.html>` | The output file. The default is `dist/<name of the folder of the file>.html`. |
| `--fragment` | Leaves out `<html>`, `<head>` and `<body>`, for a host page that adds them. |

The page opens on its own: the styles and the script are inside it. Only the fonts come from Google Fonts.

## svg

```sh
node cli.js svg <file> (--step <n> | --all | --animated) [--diagram <id>] [--theme light|dark] [--caption] [--seconds <n>] [-o <folder>]
```

| Option | Meaning |
|---|---|
| `--step <n>` | Writes step `n` only: `<folder>/<diagram id>-<n>.svg`, for example `hello-03.svg`. |
| `--all` | Writes one file for each step. |
| `--animated` | Writes one file for each diagram, `<folder>/<diagram id>.svg`, that shows the steps one after the other. |
| `--seconds <n>` | With `--animated`: the time of each step. The default is 5.6, as in the player. |
| `--diagram <id>` | For a page, or a diagram with levels: writes only that diagram. Without it, the command writes every diagram, also every level. |
| `--caption` | Writes the step number, the phase, the text and the status under the drawing. Every image of a diagram gets the height of the longest caption. |
| `--theme dark` | Uses the dark colours. The default is `light`. |
| `-o <folder>` | The output folder. The default is `dist/<name of the folder of the file>`. |

A still image has no moving dot. The arrowhead at the end where the message arrives gets the accent colour, so the direction stays clear, also for an arrow that a step runs backwards. A message label stays at the middle of its arrow.

When a diagram opens other diagrams, `svg`, `png` and `gif` write each level as separate files, named by its id, and print a warning. The images show no + mark and no way from one level to another: only `build` makes a page that connects the levels. Use `--diagram <id>` to write one level.

An animated SVG starts again after the last step, and its dots and message labels move. A browser plays it also in an `<img>` tag, for example in a README on GitHub. It has no Pause, Previous or Next, and a tool that cannot run CSS animations shows only the first step.

## png

```sh
node cli.js png <file> (--step <n> | --all) [--diagram <id>] [--theme light|dark] [--caption] [--scale <n>] [-o <folder>]
```

The command writes the same images as `svg`, as PNG files, for tools that do not take SVG. It opens each SVG in headless Chrome and saves a screenshot, four at a time.

| Option | Meaning |
|---|---|
| `--scale <n>` | The pixels for each unit of the drawing. The default 2 gives an image 2000 pixels wide for a drawing 1000 units wide. |
| Other options | As for `svg` |

The command finds Chrome or Chromium in the usual places. Set `CHROME_PATH` to use another program file.

## gif

```sh
node cli.js gif <file> [--diagram <id>] [--theme light|dark] [--caption] [--seconds <n>] [--scale <n>] [-o <folder>]
```

The command writes one animated GIF for each diagram, `<folder>/<diagram id>.gif`, for places that play a GIF but not an SVG, such as Slack or a slide. It makes the PNG of each step with Chrome, and then ffmpeg joins them with one palette for all steps, so the colours of the theme stay exact. A GIF always holds every step, and it has no moving dots.

`--seconds` and `--scale` work as for `svg` and `png`. The Oban example with captions gives a GIF of 2000 × 1800 pixels and about 700 KB.

The command finds ffmpeg on the `PATH`. Set `FFMPEG_PATH` to use another program file.

## Fonts in images

An SVG loads Inter, Source Serif 4 and IBM Plex Mono from Google Fonts when it opens in a browser on its own, and so does a PNG or a GIF, because Chrome draws it. In an `<img>` tag, and in tools that cannot load fonts from the internet, an SVG uses the fallback fonts, so a text can be a little wider.
