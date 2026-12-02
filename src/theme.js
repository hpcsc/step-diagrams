const FONTS_URL = "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=Inter:wght@400;600;700&family=Source+Serif+4:opsz,wght@8..60,600&display=swap";

const FONTS = {
  sans: '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif',
  serif: '"Source Serif 4", Georgia, serif',
  mono: '"IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, monospace',
};

const COLORS = {
  light: { bg: "#ffffff", frame: "#f2f5f7", surface: "#ffffff", fg: "#121212", muted: "#5b646a", line: "#d6dee2", accent: "#2e6f8e", "accent-ink": "#ffffff", done: "#1c7a4b", warn: "#d3140c", brand: "#e3120b" },
  dark: { bg: "#10191e", frame: "#16232a", surface: "#121d23", fg: "#eef2f4", muted: "#9aa8b0", line: "#2b3b44", accent: "#6fb3d4", "accent-ink": "#0b1418", done: "#5cc48e", warn: "#ff5a4f", brand: "#ff4a3d" },
};

const declarations = values => Object.entries(values).map(([name, value]) => `--${name}: ${value};`).join(" ");

const tokensCss = `:root { ${declarations({ ...COLORS.light, ...FONTS })} }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { ${declarations(COLORS.dark)} color-scheme: dark; }
}
:root[data-theme="dark"] { ${declarations(COLORS.dark)} color-scheme: dark; }
`;

function resolveTokens(css, theme) {
  const values = { ...COLORS[theme], ...FONTS };
  return css.replace(/var\(--([a-z-]+)\)/g, (match, name) => values[name] ?? match);
}

module.exports = { FONTS_URL, COLORS, tokensCss, resolveTokens };
