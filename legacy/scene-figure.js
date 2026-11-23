const esc = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

module.exports = function sceneFigure(spec) {
  const P = "sc-" + spec.id;
  const frames = (spec.frames || []).map(f => `
            <rect x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" rx="${f.rx ?? 10}" class="${f.cls || "phys"}"${f.box ? ` data-box="${f.box}"` : ""}/>${f.label ? `
            <text x="${f.x + 14}" y="${f.y + 20}" class="t-label" style="font-size:12px">${esc(f.label)}</text>` : ""}`).join("");
  const chips = (spec.chips || []).map(c => {
    const h = c.h || 48;
    return `
            <g class="chip${c.cls ? " " + c.cls : ""}" data-chip="${c.id}"><rect x="${c.x}" y="${c.y}" width="${c.w}" height="${h}" rx="7" class="chipbox"/>
              <text x="${c.x + 10}" y="${c.y + (c.s === undefined ? h / 2 + 4 : 20)}" class="chip-t">${esc(c.t)}</text>${c.s !== undefined ? `<text x="${c.x + 10}" y="${c.y + 37}" class="chip-s"${c.sid ? ` data-text="${c.sid}" data-init="${esc(c.s)}"` : ""}>${esc(c.s)}</text>` : ""}</g>`;
  }).join("");
  const statics = (spec.statics || []).map(t => `
            <text x="${t.x}" y="${t.y}" class="${t.cls || "t-small"}"${t.anchor ? ` text-anchor="${t.anchor}"` : ""}>${esc(t.text)}</text>`).join("");
  const texts = (spec.texts || []).map(t => `
            <text x="${t.x}" y="${t.y}" class="${t.cls || "t-small"}"${t.anchor ? ` text-anchor="${t.anchor}"` : ""} data-text="${t.id}" data-init="${esc(t.init || "")}">${esc(t.init || "")}</text>`).join("");
  const lines = (spec.lines || []).map(l => `
            <g data-lines="${l.id}" data-x="${l.x}" data-y="${l.y}" data-gap="${l.gap || 18}" data-empty="${esc(l.empty || "")}"></g>`).join("");
  const arrows = (spec.arrows || []).map(a => `
            <g class="arrow" data-arrow="${a.id}"${a.opt ? ` data-opt="1" hidden` : ""}><path d="${a.d}" class="edge${a.dash ? " dash" : ""}" marker-end="url(#${P}-ah)"${a.both ? ` marker-start="url(#${P}-ah)"` : ""}/><g class="dotg"></g></g>`).join("");

  return `
      <div class="lv-player" id="${P}">
        <div class="player">
          <div class="p-top">
            <span class="p-step" data-k="p-step"></span>
            <span class="p-scene" data-k="p-scene"></span>
            <span class="p-space"></span>
            <div class="p-btns">
              <button type="button" id="${P}-restart" data-k="p-restart">Restart</button>
              <button type="button" id="${P}-prev" data-k="p-prev">Previous</button>
              <button type="button" id="${P}-play" data-k="p-play" class="primary">Play</button>
              <button type="button" id="${P}-next" data-k="p-next">Next</button>
            </div>
          </div>
          <p class="p-text" data-k="p-text" aria-live="polite"></p>
          <p class="p-count" data-k="p-count"></p>
        </div>
        <div class="scroll">
          <svg class="d" viewBox="0 0 ${spec.w} ${spec.h}" role="img" aria-label="${esc(spec.label)}">
            <defs>
              <marker id="${P}-ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="head"/></marker>
              <marker id="${P}-ahh" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="head-hot"/></marker>
            </defs>${frames}${chips}${statics}${texts}${lines}${arrows}
          </svg>
        </div>
      </div>`;
};
