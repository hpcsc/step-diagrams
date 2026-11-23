const FONTS_URL = "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=IBM+Plex+Sans:wght@400;600&display=swap";

const FONTS = {
  sans: '"IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif',
  mono: '"IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, monospace',
};

const COLORS = {
  light: { bg: "#f5f7fa", frame: "#eaeef4", surface: "#ffffff", fg: "#1a2130", muted: "#5a6476", line: "#cbd2dd", accent: "#2d5fd6", "accent-ink": "#ffffff", done: "#1c7a4b", warn: "#b0521a" },
  dark: { bg: "#10141b", frame: "#151a23", surface: "#1a202b", fg: "#e4e8ef", muted: "#9aa4b6", line: "#364052", accent: "#7ea4ff", "accent-ink": "#0c1221", done: "#5cc48e", warn: "#f0a062" },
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
