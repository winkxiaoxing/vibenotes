export function contrast(hex) {
  const l = [0.2126, 0.7152, 0.0722].reduce((s, m, i) => {
    const v = parseInt(hex.slice(2 * i, 2 * i + 2), 16) / 255;
    return s + m * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  }, 0);
  return l > 0.179 ? "07101C" : "FFFFFF";
}
