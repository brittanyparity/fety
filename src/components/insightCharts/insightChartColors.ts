const DARK_FILL = new Set([
  "#111111",
  "#2e8f66",
  "#2E8F66",
  "#d14a34",
  "#D14A34",
  "#4a4a4a",
  "#7b63e8",
  "#7B63E8",
  "#0d9488",
  "#6366f1",
  "#6366F1",
  "#db2777",
  "#9333ea",
  "#ea580c",
  "#0284c7",
  "#5b8def",
  "#5B8DEF",
  "#e85d8f",
  "#E85D8F",
]);

export function sliceLabelColors(fill: string): { color: string; subColor: string } {
  if (DARK_FILL.has(fill)) {
    return { color: "#ffffff", subColor: "rgba(255,255,255,0.92)" };
  }
  const hex = fill.replace("#", "");
  if (hex.length === 6) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (luminance < 0.55) {
      return { color: "#ffffff", subColor: "rgba(255,255,255,0.92)" };
    }
  }
  return { color: "#111111", subColor: "rgba(17,17,17,0.72)" };
}

export function treemapCellStyle(fill: string): { color: string; textShadow: string } {
  const { color } = sliceLabelColors(fill);
  const textShadow =
    color === "#ffffff"
      ? "0 1px 2px rgba(0,0,0,0.45), 0 0 1px rgba(0,0,0,0.6)"
      : "0 1px 1px rgba(255,255,255,0.85)";
  return { color, textShadow };
}