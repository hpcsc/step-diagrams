function pathPoints(d) {
  const tokens = d.trim().split(/[\s,]+|(?=[A-Za-z])/).filter(Boolean);
  const points = [];
  let x = 0, y = 0, command = "M";
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (/^[A-Za-z]/.test(token)) {
      command = token[0];
      const rest = token.slice(1);
      if (rest) tokens.splice(i + 1, 0, rest);
      continue;
    }
    if (command === "M" || command === "L") { x = +token; y = +tokens[++i]; }
    else if (command === "H") x = +token;
    else if (command === "V") y = +token;
    else throw new Error(`path command ${command} is not supported: use M, H, V or L`);
    points.push([x, y]);
  }
  return points;
}

function pathMiddle(d) {
  const points = pathPoints(d);
  const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
  let left = lengths.reduce((sum, length) => sum + length, 0) / 2;
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i]) {
      const share = lengths[i] ? left / lengths[i] : 0;
      return [points[i][0] + (points[i + 1][0] - points[i][0]) * share, points[i][1] + (points[i + 1][1] - points[i][1]) * share];
    }
    left -= lengths[i];
  }
  return points[points.length - 1];
}

function pathNearEnd(d, distance, atStart = false) {
  const points = pathPoints(d);
  const [end, before] = atStart ? [points[0], points[1]] : [points[points.length - 1], points[points.length - 2]];
  const length = Math.hypot(before[0] - end[0], before[1] - end[1]);
  const share = length ? Math.min(distance, length / 2) / length : 0;
  return [end[0] + (before[0] - end[0]) * share, end[1] + (before[1] - end[1]) * share];
}

module.exports = { pathPoints, pathMiddle, pathNearEnd };
