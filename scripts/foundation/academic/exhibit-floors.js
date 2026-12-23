// Lower bounds measured from the built-in 4.2 presentations (4.1 print)
// and the 5.0 revision. The two page lists are independent: retaining the
// larger grand total alone could lose an object from a different page.
// Entries are slide numbers, repeated once per native object. Readings are
// exact Y values per slide, allowing transposition and reordered series.
// The two English editions lost their appendix leaf, never its exhibits.
// These fixtures constrain the shipped examples, not a user's new document.
export const exhibitFloors = {
  "role-service": {
    figures: 4,
    tables: 10,
    release: {
      pictures: [1, 3],
      charts: [5, 5, 9, 9],
      tables: [3, 4, 5, 5, 7, 8, 9, 9, 10],
    },
    revision: {
      pictures: [1, 3],
      charts: [5, 5, 9],
      tables: [2, 3, 4, 5, 5, 7, 8, 9, 10, 11, 13],
    },
    readings: {
      5: [
        5.6, 7, 8.2, 9.3, 9.8, 11.2, 13.2, 14, 14.6, 16.1, 55, 59.1, 63.2, 66.9,
        68.8, 70.9, 71.1, 73.2, 73.7, 76.7, 77.2, 78.4, 79.4, 79.8, 80, 81.4,
        84.1, 85, 85.4, 89.1,
      ],
      9: [
        -14, -12.6, -5.7, -0.2, 0, 0, 2.5, 4.4, 7.2, 7.8, 8.9, 12.5, 21.4, 23.5,
        24.1, 24.5, 24.9, 25.9, 28, 29.8, 29.9, 32.6, 34.6, 35.2, 36.7, 38.1,
        39, 41.5, 41.5, 42.4, 49.4, 52.4, 56.8, 56.8, 57,
      ],
    },
    pages: 13,
  },
  "role-curator": {
    figures: 3,
    tables: 9,
    release: {
      pictures: [1, 6],
      charts: [7, 7],
      tables: [3, 4, 5, 6, 7, 7, 8],
    },
    revision: {
      pictures: [1, 6],
      charts: [7, 7, 7],
      tables: [2, 4, 5, 6, 7, 8, 11],
    },
    readings: {
      7: [
        -3, -1.2, -1, -1, -0.6, 0, 0.3, 0.8, 1.3, 1.35, 1.4, 1.65, 2.2, 2.4,
        4.48, 11.35, 31.62, 32.97, 36.2, 36.8, 36.8, 37.2, 37.45, 39.6, 40.1,
        40.4, 41.4, 41.8, 44.35, 46, 56.1, 56.4, 57.35, 57.8, 59.7, 62.7, 63.9,
        76.1, 76.9, 77.1,
      ],
    },
    pages: 11,
  },
  "annual-city": {
    figures: 3,
    tables: 11,
    release: {
      pictures: [1, 6],
      charts: [10, 10, 11],
      tables: [3, 4, 5, 6, 7, 9, 10, 10, 11],
    },
    revision: {
      pictures: [1, 6],
      charts: [10, 10, 10, 11],
      tables: [2, 5, 6, 7, 9, 10, 11, 12, 13],
    },
    readings: {
      10: [
        1.7, 3.7, 4.4, 5.8, 6.9, 7.9, 8.5, 10.6, 13.9, 14.2, 16.1, 18.1, 32.8,
        46.7, 48.3, 51.1, 51.9, 66.4, 68, 69.4, 72.6, 73.3, 73.8, 80.5, 83.6,
        84.5, 87.3, 89, 95.1, 96.8,
      ],
      11: [
        -4.4, -3.8, -2.6, -1, -0.6, -0.5, -0.2, 0, 1.5, 1.6, 2.5, 2.5, 3.2, 3.5,
        4.2, 4.6, 7.9, 9,
      ],
    },
    pages: 13,
  },
  "annual-network": {
    figures: 4,
    tables: 12,
    release: {
      pictures: [1, 8, 11],
      charts: [4, 6, 6, 9, 9],
      tables: [3, 4, 5, 6, 8, 9, 9, 10, 11, 12],
    },
    revision: {
      pictures: [1, 8, 11],
      charts: [4, 6, 6, 9, 9],
      tables: [2, 4, 5, 6, 8, 9, 9, 10, 11, 12, 13],
    },
    readings: {
      4: [-1, -0.7, 0, 1.8, 2.1, 2.3, 3.9, 4.5, 5.2, 6, 7.9, 9.9],
      6: [5, 5, 119, 119, 2664],
      9: [
        -0.7, 0.9, 1, 2.1, 2.7, 4.8, 5.8, 6.1, 7.2, 7.7, 8.7, 8.7, 11.6, 12.6,
        13, 15.1, 17.6, 18.2, 43.4, 49, 51.4, 52.8, 54.4, 58.3, 61.6, 64.4,
        72.5, 73.7, 78.4, 81.4, 81.6, 83.5, 84, 84.4, 85, 87.1, 88.3, 88.8,
        89.2, 89.3, 89.5, 90.1,
      ],
    },
    pages: 14,
  },
  "study-spectral": {
    figures: 3,
    tables: 8,
    release: {
      pictures: [1, 2],
      charts: [6, 6, 8],
      tables: [2, 3, 4, 5, 6, 6, 8, 9],
    },
    revision: {
      pictures: [1, 2],
      charts: [6, 6, 8],
      tables: [2, 4, 5, 6, 6, 8, 9, 10],
    },
    readings: {
      6: [
        0.5, 1.1, 1.7, 2, 2.5, 3, 3, 3.5, 3.9, 5, 6.3, 6.4, 65.8, 70.4, 70.8,
        73.4, 73.4, 75.3, 79, 79, 79.8, 80.7, 81.5, 81.6, 83.6, 85.2, 87.5,
        88.2, 88.7, 91.2, 94, 95.3, 96, 96.4, 99, 99.5,
      ],
      8: [1.5, 2.6, 2.8, 4.2, 5.6, 7.1, 7.2, 7.4, 7.6, 8.7, 9.4, 9.7],
    },
    pages: 10,
  },
  slides: {
    figures: 7,
    tables: 8,
    release: {
      pictures: [1, 2, 3, 4, 10],
      charts: [5, 5, 8, 9, 9],
      tables: [2, 3, 4, 5, 5, 6, 7, 8, 9, 9, 10],
    },
    revision: {
      pictures: [1, 2, 3, 4, 10],
      charts: [5, 5, 5, 8, 9],
      tables: [2, 4, 5, 6, 7, 8, 9, 10, 11],
    },
    readings: {
      5: [
        -0.8, -0.6, -0.6, -0.4, -0.3, 0.2, 0.4, 0.5, 0.7, 0.8, 36.1, 36.3, 36.4,
        43, 43.5, 43.8, 45, 45.4, 45.6, 46.5, 46.9, 46.9, 47.2, 47.5, 47.7,
      ],
      8: [
        1, 2, 2.5, 3.9375, 4, 5, 6, 7.875, 8, 10, 10, 12, 14, 15, 15.75, 16, 20,
        23.625, 25, 30, 31.5, 35, 39.375, 40, 47.25, 55.125, 63,
      ],
      9: [
        -280, -140, -70, -17.5, 0.3125, 1.25, 2.1875, 2.5, 2.5, 5, 8.75, 10,
        17.5, 20, 20, 35, 40, 80, 160, 320,
      ],
    },
    pages: 11,
  },
  "research-briefing": {
    figures: 6,
    tables: 6,
    release: {
      pictures: [1, 2, 3, 5, 10],
      charts: [6, 6, 8, 9, 9],
      tables: [4, 4, 5, 6, 6, 8, 9, 9],
    },
    revision: {
      pictures: [1, 2, 3, 5, 10],
      charts: [6, 8, 9, 9],
      tables: [4, 4, 5, 6, 8, 9, 9],
    },
    readings: {
      6: [
        0, 0, 0, 0, 0, 0, 0, 12.5, 25, 25, 25, 37.5, 37.5, 37.5, 50, 50, 50, 50,
        50, 50, 50, 62.5, 62.5, 62.5, 62.5, 75, 75, 75, 75, 100,
      ],
      8: [
        0, 12.5, 14.3, 14.3, 25, 28.6, 28.6, 37.5, 42.9, 42.9, 50, 57.1, 57.1,
        62.5, 71.4, 71.4, 75, 85.7, 85.7, 87.5, 100,
      ],
      9: [0, 9.13, 10.75, 13, 14, 14, 14.6, 17.2, 27, 27, 32, 32],
    },
    pages: 10,
  },
  record: {
    figures: 3,
    tables: 3,
    pages: 3,
  },
  daily: {
    figures: 3,
    tables: 2,
    pages: 3,
  },
  test: {
    figures: 3,
    tables: 3,
    pages: 3,
  },
  "style-brief": {
    figures: 4,
    tables: 4,
    pages: 5,
  },
  "paper-rdt": {
    figures: 8,
    tables: 5,
    pages: 10,
  },
  "paper-pi": {
    figures: 14,
    tables: 3,
    pages: 10,
  },
  "edition-methods": {
    figures: 3,
    tables: 5,
    pages: 5,
  },
  "style-paper": {
    figures: 4,
    tables: 3,
    pages: 6,
  },
  "study-robot": {
    figures: 2,
    tables: 1,
    pages: 1,
  },
  "study-acoustics": {
    figures: 1,
    tables: 1,
    pages: 1,
  },
};
