const { build, check } = require("./build");
const { diagramHtml } = require("./markup");
const { checkDiagram } = require("./check");
const { stepSvg, animatedSvg } = require("./svg");
const { svgToPng, svgsToPngs } = require("./png");
const { pngsToGif } = require("./gif");

module.exports = { build, check, checkDiagram, diagramHtml, stepSvg, animatedSvg, svgToPng, svgsToPngs, pngsToGif };
