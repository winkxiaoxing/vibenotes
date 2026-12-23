// Published as plain data inside the interactive studies. Dimensions in m,
// times in milliseconds. The financial case is a synthetic capacity budget.
export const pilot = {
  weeks: 6,
  minutes: 15,
  capacity: 120,
  setup: 240,
  review: 12,
  scenarios: [24, 48, 72],
};
export const site = {
  length: 12,
  depth: 8,
  height: 3.6,
  table: [3, 3.4, 6, 1.2, 0.75],
  shelves: [1, 0.15, 10, 0.45, 2.4],
  entry: [0, 5.8],
  stops: [
    [1.5, 5.8],
    [1.5, 1.65],
    [6, 1.65],
    [10.5, 1.65],
    [10.5, 6.6],
    [6, 6.6],
  ],
  chairs: Array.from({ length: 12 }, (_, i) => [
    3.5 + (i % 6),
    i < 6 ? 2.98 : 5.02,
  ]),
};
export const delay = {
  concurrency: [10, 20, 30, 40, 50],
  batch: [180, 240, 320, 390, 480],
  stream: [120, 165, 210, 260, 310],
  trace: [60, 115, 35],
  phases: ["排队", "首包生成", "解码与缓冲"],
};
export const palette = [
  ["夜墨", "#192741"],
  ["墨紫", "#392C61"],
  ["雾紫", "#AC9AFF"],
  ["薄荷", "#69EED4"],
  ["纸白", "#F4EEFF"],
];
