const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFile } = require("child_process");
const { STEP_SECONDS } = require("./svg");

const ONE_PALETTE_FOR_ALL_STEPS = "split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=none";

function findFfmpeg() {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  const names = process.platform === "win32" ? ["ffmpeg.exe"] : ["ffmpeg"];
  const folders = (process.env.PATH || "").split(path.delimiter).filter(Boolean);
  const found = folders.flatMap(folder => names.map(name => path.join(folder, name))).find(file => fs.existsSync(file));
  if (!found) throw new Error("GIF output needs ffmpeg. Install it, or set FFMPEG_PATH to its program file.");
  return found;
}

function runFfmpeg(ffmpeg, args) {
  return new Promise((resolve, reject) => {
    execFile(ffmpeg, args, { timeout: 120000 }, (error, stdout, stderr) => (error ? reject(new Error(`ffmpeg failed: ${stderr || error.message}`)) : resolve()));
  });
}

async function pngsToGif(pngs, { seconds = STEP_SECONDS, ffmpeg = findFfmpeg() } = {}) {
  if (!(seconds > 0)) throw new Error("the seconds for each step must be a number above 0");
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "step-diagrams-gif-"));
  try {
    pngs.forEach((png, i) => fs.writeFileSync(path.join(folder, `step-${String(i + 1).padStart(4, "0")}.png`), png));
    const gifFile = path.join(folder, "steps.gif");
    await runFfmpeg(ffmpeg, [
      "-loglevel", "error",
      "-framerate", `1000/${Math.round(seconds * 1000)}`,
      "-i", path.join(folder, "step-%04d.png"),
      "-vf", ONE_PALETTE_FOR_ALL_STEPS,
      "-loop", "0",
      gifFile,
    ]);
    return fs.readFileSync(gifFile);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

module.exports = { pngsToGif, findFfmpeg };
