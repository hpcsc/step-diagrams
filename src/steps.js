function esc(t) {
  return String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function stepStates(steps) {
  const states = [];
  let carried = { texts: {}, lists: {}, tables: {}, failed: [], stopped: [], hidden: [], filled: [] };
  for (const step of steps) {
    carried = {
      texts: { ...carried.texts, ...(step.texts || {}) },
      lists: { ...carried.lists, ...(step.lists || {}) },
      tables: { ...carried.tables, ...(step.tables || {}) },
      failed: step.failed || carried.failed,
      stopped: step.stopped || carried.stopped,
      hidden: step.hidden || carried.hidden,
      filled: step.filled || carried.filled,
    };
    const active = (step.active || []).map(entry => ({ id: entry.replace(/<$/, ""), reverse: entry.endsWith("<") }));
    states.push({ ...step, ...carried, active });
  }
  return states;
}

function partState(state, id, optional) {
  const active = state.active.some(a => a.id === id);
  return {
    active,
    failed: state.failed.includes(id),
    stopped: state.stopped.includes(id),
    filled: state.filled.includes(id),
    hidden: state.hidden.includes(id) || (optional && !active),
  };
}

function listItemsSvg(items, list) {
  if (!items.length) return `<text x="${list.x}" y="${list.y}" class="t-small">${esc(list.empty)}</text>`;
  return items.map((item, i) => {
    const text = typeof item === "string" ? item : item.text;
    const style = typeof item === "string" ? "" : " t-" + item.style;
    return `<text x="${list.x}" y="${list.y + i * list.gap}" class="t-${list.style}${style}">${esc(text)}</text>`;
  }).join("");
}

function tableRowsSvg(rows, table) {
  const top = table.y + 28;
  if (!rows.length) return `<text x="${table.x}" y="${top}" class="t-small">${esc(table.empty)}</text>`;
  return rows.map((row, r) => row.map((cell, c) => {
    const styled = cell !== null && typeof cell === "object";
    const style = styled && cell.style ? " t-" + cell.style : "";
    return `<text x="${table.columns[c].x}" y="${top + r * table.gap}" class="t-${table.columns[c].style}${style}">${esc(styled ? cell.text : cell)}</text>`;
  }).join("")).join("");
}

function badgeSvg(kind, x, y) {
  if (kind === "crash") {
    return `<g class="badge crash"><circle cx="${x}" cy="${y}" r="10"/><path d="M${x + 1.5} ${y - 6.5} L${x - 4} ${y + 1} H${x} L${x - 1.5} ${y + 6.5} L${x + 4} ${y - 1} H${x} Z"/></g>`;
  }
  return `<g class="badge lost"><circle cx="${x}" cy="${y}" r="9"/><path d="M${x - 4} ${y - 4} L${x + 4} ${y + 4} M${x + 4} ${y - 4} L${x - 4} ${y + 4}"/></g>`;
}

function messageSvg(text, x, y) {
  const w = String(text).length * 6 + 12;
  return `<g class="message"><rect x="${x - w / 2}" y="${y - 8}" width="${w}" height="16" rx="8"/><text x="${x}" y="${y + 3.5}" text-anchor="middle">${esc(text)}</text></g>`;
}

function dotSvg(path, reverse, message) {
  const backwards = reverse ? ' keyPoints="1;0" keyTimes="0;1" calcMode="linear"' : "";
  const token = message ? messageSvg(message, 0, 0) : '<circle class="dot" r="4.5"/>';
  return `<g class="moving">${token}<animateMotion dur="1.3s" repeatCount="indefinite" path="${path}"${backwards}/></g>`;
}

module.exports = { esc, stepStates, partState, listItemsSvg, tableRowsSvg, badgeSvg, messageSvg, dotSvg };
