# The data format

A diagram file holds one object. A page file holds one object that holds diagrams. A file is JSON, or a JavaScript module that exports the same object. A module can compute its data, for example the steps from a model of jobs. The library runs a module as code when it loads it, so load only modules that you trust.

[`schema.json`](schema.json) describes the same format as a JSON Schema. Put `"$schema"` with the path of that file at the top of a JSON diagram or page, for example `"$schema": "../../docs/schema.json"`. An editor such as VS Code then completes the field names, shows what each field does, and marks an unknown field or a wrong value. The check of the library does not use the schema.

## Diagram

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Unique on the page. The HTML ids of the player start with `d-<id>`. |
| `width`, `height` | number | The size of the drawing, in `viewBox` units. |
| `label` | string | A description for screen readers. Say what the diagram shows. |
| `title` | string | The page title when you build the diagram on its own. |
| `caption` | string | HTML under the diagram when you build the diagram on its own. |
| `frames` | list | Rectangles that group or hold other parts. |
| `boxes` | list | The parts that act: a process, a callback, a plug. |
| `texts` | list | Fixed texts, and text slots that steps change. |
| `lists` | list | Places for a list of lines that steps change. |
| `tables` | list | Tables with column titles. Steps set their rows. |
| `arrows` | list | Lines between parts. |
| `callouts` | list | Notes with a line to one point, for the steps that make them active. |
| `brackets` | list | Lines with a label that join the parts on one side of them, such as the two ends of a link. |
| `steps` | list | The states that the player shows, in order. |

All ids share one name space: a frame, a box, a text, a list, an arrow and a bracket cannot have the same id.

### Colours

Arrows, boxes and brackets can carry a colour: `slate`, `red`, `green`, `amber`, `violet` or `grey`. Each colour has a light and a dark value, and the page uses the value of its theme. Give each colour one meaning in a diagram, for example `slate` for the audio of a call and `red` for a hand-over, and say what each one means in a legend. Without a colour, a part uses the ink colour.

### Frames

| Field | Meaning |
|---|---|
| `id` | Optional. Needed when a step makes the frame `active` or `stopped`. The frame label gets the same id. |
| `x`, `y`, `w`, `h` | The rectangle. |
| `rx` | The corner radius. The default is 10. |
| `label` | Optional. Text at the top left. |
| `style` | `panel` (the default): a solid box that holds parts. `group`: a tinted dashed area. `logical`: a dashed outline for something that is not physical. |
| `shape` | Optional. `cylinder` draws the frame as a store, such as a database. The label moves below the top. |
| `opens` | Optional. A closer diagram. See [Levels](#levels). |

An active panel gets an outline in the accent colour.

### Boxes

| Field | Meaning |
|---|---|
| `id` | Required. |
| `x`, `y`, `w` | The position and width. |
| `h` | The height. The default is 48. |
| `title` | The first line, in bold. |
| `sub` | Optional. The second line, smaller. |
| `titleId`, `subId` | Optional. Ids that let steps change the title or the second line, through `texts`. |
| `style` | Optional. `logical`: a dashed outline. `solid`: always filled, with the ink colour or the colour of the tone. |
| `tone` | Optional. A [colour](#colours): a tinted fill and an outline in that colour. Use one tone for one kind of part, such as the parts of a partner system. |
| `center` | Optional. `true` centres the texts. Use it for narrow boxes. |
| `shape` | Optional. `cylinder` for a store, `circle` for a state or an event, `person` for a user. A circle always centres its texts. A person box has a person icon at the left, so its texts have 26 units less room. A shape keeps the rectangle of the box for the check and for the arrows. |
| `opens` | Optional. A closer diagram. See [Levels](#levels). |

A box can be `active` (accent fill), `failed` (warning fill), `filled` (accent fill that carries over), or `stopped` (faded and dashed). A box with a tone fills with the colour of its tone when it is active or filled.

### Texts

| Field | Meaning |
|---|---|
| `id` | Optional. With an id, steps can change the text through `texts`, and make it `active` or `failed`. |
| `x`, `y` | The start of the text, or its middle or end with `anchor`. |
| `value` | The text at the start. |
| `style` | `small` (the default), `muted`, `label`, `title`, `mono`, `code`, `head`, `mono-small`, `accent`, `done`, `failed`. |
| `anchor` | `middle` or `end`. |
| `rotate` | Optional. Degrees, for example `-90` for a vertical label. |

### Lists

| Field | Meaning |
|---|---|
| `id` | Required. |
| `x`, `y` | The first line. |
| `gap` | The distance between lines. The default is 18. |
| `style` | The style of each line: `list` (the default), `mono` or `plain`. |
| `empty` | The text to show when the list is empty. |

A step sets a list to an array. An item is a string, or `{ text, style }` with the style `muted`, `active`, `done` or `failed`.

### Tables

| Field | Meaning |
|---|---|
| `id` | Required. |
| `x`, `y` | The start of the first column, and the baseline of the column titles. The first row is 28 units lower. |
| `columns` | `[{ title, width, style }]`. `style` is the style of the cells: `list` (the default), `mono` or `plain`. |
| `gap` | The distance between rows. The default is 22. |
| `empty` | The text to show when the table has no rows. |

A step sets the rows of a table to an array of rows. A row is an array of cells, one for each column. A cell is a string, or `{ text, style }` as for a list.

### Arrows

| Field | Meaning |
|---|---|
| `id` | Required. |
| `path` | An SVG path with absolute `M`, `H`, `V` and `L` commands only. The arrowhead is at the end. |
| `both` | `true` adds an arrowhead at the start. |
| `labels` | Optional. `[{ x, y, text, anchor, id }]`. A label with an id is a text slot. |
| `optional` | `true` shows the arrow only in the steps that make it active. Use it for a message that happens once. |
| `dashed` | `true` draws a dashed line. |
| `color` | Optional. A [colour](#colours) for the line, its head, its dot and its message. |
| `thick` | `true` draws a thick line. Use it for the main path of the diagram. |
| `number` | Optional. A short label in a circle on the arrow, at most 3 characters, for example the number of a step in the caption. |
| `numberAt` | Optional. The point `[x, y]` of the number. The default is the middle of the arrow. A message stays at the middle in a still image, so move the number when the arrow carries a message. |
| `crossingAllowed` | `true` stops the check from reporting this arrow when it crosses a part. |

An arrow that is not active in a step is drawn faded. An active arrow is drawn at full strength and a little thicker, and its dot moves.

### Brackets

| Field | Meaning |
|---|---|
| `id` | Optional. Needed when a step makes the bracket `active`. |
| `x`, `y` | The start of the line. |
| `w` | The length of a bracket across. Give `w` or `h`, not both. |
| `h` | The length of a bracket down. |
| `side` | Where the label goes: `up` or `down` for a bracket across, `left` or `right` for a bracket down. The ticks at the ends point the other way, at the parts. |
| `label` | The label, in bold. |
| `sub` | Optional. A second line under the label, smaller. |
| `color` | Optional. A [colour](#colours) for the line and the label. |

A bracket shows that two parts belong together, for example the two ends of a SIP trunk. Put its ticks over the inner parts of the boxes, so that they do not meet the arrows.

### Callouts

| Field | Meaning |
|---|---|
| `id` | Required. A callout shows only in the steps that name this id in `active`. |
| `x`, `y`, `w` | The top left corner and the width. The text wraps to the width, and the height follows from the number of lines. |
| `text` | The note. |
| `to` | Optional. The point `[x, y]` that the line goes to, from the nearest edge of the note. |
| `warning` | `true` uses the warning colour, for example for a note about a bug. |

A callout draws over the other parts. Put it where it covers nothing that its steps need.

### Levels

A box or a frame can open a closer diagram: a level. `opens` is the path of the diagram file, relative to the file that names it. A JavaScript file can also put the diagram object itself there.

```json
{ "id": "oban", "x": 500, "y": 200, "w": 180, "title": "Oban", "opens": "../elixir-phoenix-runtime/diagrams/oban.js" }
```

- In the player, the part gets a small + mark. A click on the part, or Enter when the part has the focus, shows the closer diagram in the same place, at step 1.
- A path of links above the player leads back up. Each link shows the `title` of its diagram, or the `id` when there is no title.
- A level is a full diagram with its own steps, so it can have every part that a diagram has. A level can open more levels.
- `svg`, `png` and `gif` write every level as an ordinary diagram, named by its id, and print a warning: the images have no + mark, and nothing in them leads from one level to another. Only the page that `build` makes connects the levels.
- Every level must have its own id on the page. A diagram that opens itself, also through other levels, is an error.

## Steps

| Field | Carries over | Meaning |
|---|---|---|
| `phase` | no | A short name for a group of steps. The player shows it above the text. |
| `warning` | no | `true` shows the phase in the warning colour. |
| `text` | no | What happens in this step, in one to three sentences. Required. |
| `status` | no | One line under the text, for example the counts at this moment. |
| `active` | no | Ids of the boxes, frames, texts and arrows of this step. End an arrow id with `<` to move the dot backwards. |
| `messages` | no | `{ arrowId: text }`: what an active arrow carries in this step, for example `:get` or `GET /users/1`. The label moves along the arrow in place of the dot. In a still image, and in the player with reduced motion, it stays at the middle of the arrow. Keep it short: each character needs about 6 units. |
| `badges` | no | `{ id: kind }`: a mark for this step only. `crash` on a box or a frame draws a lightning mark at its top right corner. `lost` on an arrow draws an X near the end where the message arrives, for a message that is lost or dropped. |
| `texts` | yes | `{ id: value }` for text slots, box titles, box second lines and arrow labels. |
| `lists` | yes | `{ id: [items] }`. |
| `tables` | yes | `{ id: [rows] }`. |
| `failed` | yes | Ids of parts that crashed or refused. |
| `stopped` | yes | Ids of parts that no longer run. |
| `hidden` | yes | Ids of parts that do not exist at this moment. |
| `filled` | yes | Ids of boxes that hold something, for example a slot that holds a job. |

A field that carries over keeps its value until a later step sets it again. To clear `failed`, set it to `[]`.

## Page

| Field | Meaning |
|---|---|
| `title` | The page title, and the heading when there is no `heading`. |
| `heading` | Optional. A different heading. |
| `intro` | Optional. HTML under the heading. |
| `blocks` | The content of a page without tabs. |
| `tabs` | `[{ id, label, blocks }]` for a page with tabs. The address `#<id>` opens a tab. |
| `css` | Optional. More CSS. |

A block is one of these:

| Block | Meaning |
|---|---|
| `{ diagram, title, caption }` | A diagram in a section, with a heading and a caption. `diagram` is the path of a diagram file, relative to the page file, or the diagram object itself. The caption is HTML. |
| `{ html }` | Fixed HTML. |
| `{ file }` | Fixed HTML from a file, relative to the page file. |
| `{ legend: [item, …] }` | A legend. An item is `[kind, text]` with the kind `panel`, `logical`, `solid` or `active`, or one of the drawings below. |
| `{ facts: [html, …], title }` | A list of facts. The title is "Good to know" by default. |

A legend item can also draw what a diagram draws, so that the legend matches the colours:

| Item | Draws |
|---|---|
| `{ line: colour, thick, dashed, text }` | A line in a [colour](#colours), or in the ink colour with `"ink"`. `thick` and `dashed` are optional. |
| `{ box: colour, text }` | A box in a tone. |
| `{ bracket: true, text }` | A bracket. A colour in place of `true` draws it in that colour. |

Fixed HTML can hold its own SVG. Use the class `diagram` on the `<svg>` to get the same text styles, and the classes `panel`, `logical`, `group`, `solid` and `rule` on shapes.

## Layout advice

- Put parts on a grid. Leave at least 14 units between two boxes that an arrow joins, and 40 units where an arrow needs a label.
- Draw arrows with horizontal and vertical segments. A diagonal is fine for a short line between two rows.
- A box title fits when its characters times 7.8 are at most the width minus 16. A second line fits at 6.1 units for each character.
- One step moves one thing. When a step needs more than three sentences, split it.
- Use colour for meaning, not for decoration. Two or three colours are enough for most diagrams. Make the main path `thick`.
- Run `check` after every change, and look at the result once in a browser.
