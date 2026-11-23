function esc(t) {
  return String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function stepStates(steps) {
  const states = [];
  let carried = { texts: {}, lists: {}, failed: [], stopped: [], hidden: [], filled: [] };
  for (const step of steps) {
    carried = {
      texts: { ...carried.texts, ...(step.texts || {}) },
      lists: { ...carried.lists, ...(step.lists || {}) },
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

function dotSvg(path, reverse) {
  const backwards = reverse ? ' keyPoints="1;0" keyTimes="0;1" calcMode="linear"' : "";
  return `<circle class="dot" r="4.5"><animateMotion dur="1.3s" repeatCount="indefinite" path="${path}"${backwards}/></circle>`;
}

module.exports = { esc, stepStates, partState, listItemsSvg, dotSvg };
