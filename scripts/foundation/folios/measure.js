import sharp from "sharp";

export const filename = (id, n) => "folio-" + id + "-" + n + ".jpg";
export const percent = (n, d) => +((100 * n) / d).toFixed(1);
export async function measure(id) {
  return Promise.all(
    [1, 2, 3, 4].map(async (n) => {
      const {
        data,
        info: { width, height },
      } = await sharp("templates/_assets/" + filename(id, n))
        .toColourspace("srgb")
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      const bins = Array(6).fill(0);
      let red = 0,
        avg = 0;
      const size = width * height;
      for (let i = 0; i < data.length; i += 3) {
        const r = data[i],
          g = data[i + 1],
          b = data[i + 2];
        const level = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
        avg += level;
        bins[Math.floor((level * 6) / 256)]++;
        if (r >= 90 && r > g * 1.5 && r > b * 1.5) red++;
      }
      const counts = bins.map((v) => percent(v, size));
      const low = percent(bins[0] + bins[1], size);
      const high = percent(bins[4] + bins[5], size);
      return {
        width,
        height,
        avg: +(avg / size).toFixed(1),
        counts,
        red: percent(red, size),
        low,
        high,
        mid: +(100 - low - high).toFixed(1),
      };
    }),
  );
}
export const scale = [
  "0–42",
  "43–85",
  "86–127",
  "128–170",
  "171–213",
  "214–255",
];
export const method =
  "按原图逐像素计算 Y′ = 0.2126R + 0.7152G + 0.0722B，取整后用 0–85、86–170、171–255 分为暗、中、亮三档。六档图将每档再分两份。占比保留一位小数，三档图的舍入余数计入中间调。红色像素要求 R 至少为 90，且分别大于 G、B 的 1.5 倍。";
