const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFile } = require("child_process");
const { pathToFileURL } = require("url");

const CHROME_FILES = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
];
const CHROME_COMMANDS = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"];
const WAIT_FOR_FONTS = "--virtual-time-budget=5000";

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const folders = (process.env.PATH || "").split(path.delimiter).filter(Boolean);
  const onPath = CHROME_COMMANDS.flatMap(name => folders.map(folder => path.join(folder, name)));
  const found = [...CHROME_FILES, ...onPath].find(file => fs.existsSync(file));
  if (!found) throw new Error("PNG output needs Chrome or Chromium. Install one, or set CHROME_PATH to its program file.");
  return found;
}

function svgSize(svg) {
  const root = svg.slice(0, svg.indexOf(">"));
  const size = name => Number((root.match(new RegExp(` ${name}="([0-9.]+)"`)) || [])[1]);
  return { width: Math.ceil(size("width")), height: Math.ceil(size("height")) };
}

function runChrome(chrome, args) {
  return new Promise((resolve, reject) => {
    execFile(chrome, args, { timeout: 60000 }, error => (error ? reject(new Error(`Chrome failed: ${error.message}`)) : resolve()));
  });
}

async function svgToPng(svg, { scale = 2, chrome = findChrome() } = {}) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "step-diagrams-png-"));
  try {
    const svgFile = path.join(folder, "image.svg"), pngFile = path.join(folder, "image.png");
    fs.writeFileSync(svgFile, svg);
    const { width, height } = svgSize(svg);
    await runChrome(chrome, [
      "--headless",
      "--disable-gpu",
      "--hide-scrollbars",
      "--no-first-run",
      "--no-default-browser-check",
      `--user-data-dir=${path.join(folder, "profile")}`,
      `--force-device-scale-factor=${scale}`,
      `--window-size=${width},${height}`,
      WAIT_FOR_FONTS,
      `--screenshot=${pngFile}`,
      pathToFileURL(svgFile).href,
    ]);
    return fs.readFileSync(pngFile);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

async function svgsToPngs(svgs, { scale = 2, processes = 4 } = {}) {
  const chrome = findChrome();
  const pngs = new Array(svgs.length);
  let next = 0;
  const worker = async () => {
    while (next < svgs.length) {
      const i = next++;
      pngs[i] = await svgToPng(svgs[i], { scale, chrome });
    }
  };
  await Promise.all(Array.from({ length: Math.min(processes, svgs.length) }, worker));
  return pngs;
}

module.exports = { svgToPng, svgsToPngs, findChrome };
