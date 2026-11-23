const { build, check } = require("./build");
const { diagramHtml } = require("./markup");
const { checkDiagram } = require("./check");
const { stepSvg, animatedSvg } = require("./svg");
const { svgToPng } = require("./png");

module.exports = { build, check, checkDiagram, diagramHtml, stepSvg, animatedSvg, svgToPng };
