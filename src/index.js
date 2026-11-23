const { build, check } = require("./build");
const { diagramHtml } = require("./markup");
const { checkDiagram } = require("./check");

module.exports = { build, check, checkDiagram, diagramHtml };
