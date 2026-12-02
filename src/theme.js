const FONTS_URL = "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=Inter:wght@400;600;700&family=Source+Serif+4:opsz,wght@8..60,600&display=swap";

const FONTS = {
  sans: '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif',
  serif: '"Source Serif 4", Georgia, serif',
  mono: '"IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, monospace',
};

const NAMED = {
  light: {
    slate: ["#2e6f8e", "#e3ecf0"],
    red: ["#d3140c", "#fdeceb"],
    green: ["#1c7a4b", "#e2f1e8"],
    amber: ["#a8620a", "#fbefdb"],
    violet: ["#6a4fb3", "#eeeaf8"],
    grey: ["#5b646a", "#eef1f3"],
  },
  dark: {
    slate: ["#6fb3d4", "#18303d"],
    red: ["#ff5a4f", "#3a1d1d"],
    green: ["#5cc48e", "#15301f"],
    amber: ["#f0b062", "#35290f"],
    violet: ["#b6a1f0", "#2a2342"],
    grey: ["#9aa8b0", "#1f2c33"],
  },
};

const COLOR_NAMES = Object.keys(NAMED.light);

const named = theme => Object.fromEntries(Object.entries(NAMED[theme]).flatMap(([name, [strong, tint]]) => [[name, strong], [`${name}-tint`, tint]]));

const COLORS = {
  light: { bg: "#ffffff", frame: "#f2f5f7", surface: "#ffffff", fg: "#121212", muted: "#5b646a", line: "#d6dee2", accent: "#2e6f8e", "accent-ink": "#ffffff", done: "#1c7a4b", warn: "#d3140c", brand: "#e3120b", ...named("light") },
  dark: { bg: "#10191e", frame: "#16232a", surface: "#121d23", fg: "#eef2f4", muted: "#9aa8b0", line: "#2b3b44", accent: "#6fb3d4", "accent-ink": "#0b1418", done: "#5cc48e", warn: "#ff5a4f", brand: "#ff4a3d", ...named("dark") },
};

const declarations = values => Object.entries(values).map(([name, value]) => `--${name}: ${value};`).join(" ");

const tokensCss = `:root { ${declarations({ ...COLORS.light, ...FONTS })} }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { ${declarations(COLORS.dark)} color-scheme: dark; }
}
:root[data-theme="dark"] { ${declarations(COLORS.dark)} color-scheme: dark; }
`;

const namedCss = COLOR_NAMES.map(c => `
.diagram .arrow.c-${c} .edge { stroke: var(--${c}); }
.diagram .m-${c} { fill: var(--${c}); }
.diagram .arrow.c-${c} .dot, .diagram .arrow.c-${c} .message rect, .diagram .arrow.c-${c} .number circle { fill: var(--${c}); }
.diagram .box.tone-${c} .shape { fill: var(--${c}-tint); stroke: var(--${c}); }
.diagram .box.tone-${c} .icon { fill: var(--${c}); }
.diagram .box.tone-${c}.active .shape, .diagram .box.tone-${c}.filled .shape, .diagram .box.tone-${c}.solid .shape { fill: var(--${c}); stroke: var(--${c}); }
.diagram .box.tone-${c}.active .icon, .diagram .box.tone-${c}.filled .icon, .diagram .box.tone-${c}.solid .icon { fill: var(--accent-ink); }
.diagram .box.tone-${c}.failed .shape { fill: var(--warn); stroke: var(--warn); }
.diagram .bracket.c-${c} path { stroke: var(--${c}); }
.diagram .bracket.c-${c} .bracket-label { fill: var(--${c}); }`).join("") + "\n";

function resolveTokens(css, theme) {
  const values = { ...COLORS[theme], ...FONTS };
  return css.replace(/var\(--([a-z-]+)\)/g, (match, name) => values[name] ?? match);
}

module.exports = { FONTS_URL, COLORS, COLOR_NAMES, tokensCss, namedCss, resolveTokens };
