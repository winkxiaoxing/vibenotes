// Demonstration only. In these 16 traces both estimates occur at or after
// the reference pulse. Offsets are in milliseconds, ordered by reflection.
export const soundLesson = {
  labels: ["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ"],
  peak: [
    [0, 1, 1, 2],
    [2, 2, 3, 1],
    [3, 4, 5, 4],
    [4, 5, 5, 6],
  ],
  crossing: [
    [0, 1, 1, 2],
    [1, 1, 2, 0],
    [1, 2, 3, 2],
    [1, 1, 1, 5],
  ],
};
export const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
export const soundRows = soundLesson.crossing.map((values, i) => [
  soundLesson.labels[i],
  ...values,
  mean(values),
]);

// Reconstruct a demonstration waveform for both the live slider and the Office figure.
export const soundTrace = (n) => {
  const i = Math.floor(n / 4),
    j = n % 4,
    peak = soundLesson.peak[i][j] + 10,
    start = soundLesson.crossing[i][j] + 10;
  const v = Array.from({ length: 30 }, (_, k) => {
    const noise = 0.038 + 0.077 * Math.abs(Math.sin(k * 7 + n));
    if (k === peak) return 1;
    if (k === start) return 0.65;
    if (k === 10) return 0.29;
    if (k > peak)
      return (
        noise + 0.38 * Math.abs(Math.sin(k * 2.8)) * Math.exp(-(k - peak) / 9)
      );
    return noise + (k > 10 ? 0.25 * Math.abs(Math.sin(k * 4.7)) : 0);
  });
  return { v, peak, start };
};
