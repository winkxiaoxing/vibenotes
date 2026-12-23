// Check the values as a reader sees them. These comparisons deliberately
// don't call the renderer, its rounding helpers, or the source-data formulas.
import assert from "node:assert/strict";

function number(v) {
  const s = String(v).replaceAll("−", "-").replace(/%$/, "").trim();
  assert.ok(s && Number.isFinite(+s), "Expected a measurement, got " + v);
  return +s;
}
const col = (s) => s.charCodeAt(0) - 64;
const tidy = (s) => s.replaceAll("\n", "").trim();
const equal = (v, w, at) => {
  assert.ok(
    Math.abs(number(v) - number(w)) < 1e-7,
    at + " expected " + w + ", got " + v,
  );
};
const round = (v, d = 2) =>
  Math.round((v + Number.EPSILON) * 10 ** d) / 10 ** d;

export function verifyReadings(decks) {
  const stats = { checked: 0, differences: 0, chartPages: 0 };
  for (const d of decks)
    for (const [index, { books, tables }] of d.pages.entries()) {
      if (!books.length) continue;
      const page = d.id + "/" + (index + 1);
      stats.chartPages++;
      const [first, second] = tables;
      const [book, other] = books.map((b) => b.rows);
      function check(actual, expected) {
        equal(actual, expected, page);
        stats.checked++;
      }
      function delta(actual, x, y) {
        equal(actual, number(x) - number(y), page);
        stats.differences++;
      }
      if (["组别", "原值"].includes(first[0][0])) {
        // Verify the plotted points against the *printed* tables and all
        // signed contrasts against their operands. A horizontal value axis
        // enumerates labels from bottom to top in the native workbook.
        assert.equal(tables.length, 2, page);
        const name = (i) => first[i][0].replace(/^[A-Z]\s+/, "");
        const tasks = first[0].slice(1).map(tidy);
        assert.deepEqual(second[0].slice(1).map(tidy), tasks, page);
        assert.deepEqual(
          book[0].slice(1),
          first.slice(1).map((_, i) => name(i + 1)),
          page,
        );
        const adjacent = [
          "slides/5",
          "annual-city/10",
          "role-curator/7",
        ].includes(page);
        assert.equal(books.length, adjacent ? 3 : 2, page);
        if (adjacent)
          assert.deepEqual(
            second.slice(1).map((r) => r[0]),
            ["B − A", "C − B"],
            page,
          );
        for (const [i, sheet] of books.entries()) {
          const reversed =
            i === 1 &&
            ["slides/5", "role-curator/7", "role-service/9"].includes(page);
          const rows = sheet.rows.slice(1);
          if (reversed) rows.reverse();
          assert.deepEqual(
            rows.map((r) => r[0]),
            tasks,
            page,
          );
          const columns =
            i === 0 ? first.slice(1) : adjacent ? [second[i]] : second.slice(1);
          assert.equal(sheet.rows[0].length, columns.length + 1, page);
          for (const [j, [label, ...values]] of columns.entries()) {
            const pair = i && /^([A-Z]) − ([A-Z])$/.exec(label);
            if (i) {
              assert.ok(pair, page);
              const formula =
                adjacent || first[0][0] === "原值"
                  ? label
                  : name(col(pair[1])) + " − " + name(col(pair[2]));
              assert.equal(sheet.rows[0][j + 1], formula, page);
            }
            for (const [k, v] of values.entries()) {
              check(rows[k][j + 1], v);
              if (i)
                delta(
                  v,
                  first[col(pair[1])][k + 1],
                  first[col(pair[2])][k + 1],
                );
            }
          }
        }
      } else if (first[0].slice(-2).join() === "C − A,C − B") {
        // A horizontal bar chart stores categories bottom to top.
        const rows = first.slice(1).reverse();
        assert.equal(book.length - 1, rows.length, page);
        for (const [i, [task, a, b, c, ca, cb]] of rows.entries()) {
          const [key, cbChart, caChart] = book[i + 1];
          assert.equal(task, key, page);
          check(cbChart, cb);
          check(caChart, ca);
          delta(cb, c, b);
          delta(ca, c, a);
        }
      } else if (page === "slides/8") {
        assert.deepEqual(first, book, page);
        for (const row of book.slice(1)) {
          // GiB for a two-byte element and eight KV heads of dimension 128.
          const tokens = number(row[0]) * 1024;
          [32, 80, 126].forEach((layers, j) =>
            check(row[1 + j], (tokens * layers * 2 * 8 * 128 * 2) / 2 ** 30),
          );
        }
      } else if (page === "research-briefing/8") {
        // The historic observations only cover part of this what-if curve.
        const n = 8;
        assert.equal(book.length, n);
        for (let k = 1; k < n; k++) {
          const [label, less, base, more] = book[k];
          assert.equal(+label, k);
          check(less, round((100 * (k - 1)) / (n - 1), 1));
          check(base, (100 * k) / n);
          check(more, round((100 * k) / (n - 1), 1));
        }
        for (const [, fraction, ...row] of first.slice(1)) {
          const [k, total] = fraction.split(" / ").map(number);
          assert.equal(total, n);
          row.forEach((v, i) => equal(v, book[k][i + 1], page));
        }
      } else if (page === "research-briefing/9") {
        // The table marks a local network hop as inapplicable. In a stack it
        // contributes zero. Compare both the segments and the total latency.
        const byDevice = {};
        for (const [device, ...values] of book.slice(1)) {
          const loc = device === "本机" ? 2 : 3;
          for (const [i, v] of values.entries()) {
            assert.equal(book[0][i + 1], first[i + 1][0]);
            const native = first[i + 1][loc];
            if (native === "—")
              assert.ok(loc === 2 && first[i + 1][0] === "异机网络");
            check(v, native === "—" ? 0 : native);
          }
          byDevice[device] = values.reduce((s, v) => s + number(v), 0);
          equal(byDevice[device], first.at(-1)[loc], page);
        }
        assert.equal(other.length, 3, page);
        equal(other[1][0], byDevice["本机"], page);
        equal(other[2][0], byDevice["异机"], page);
        for (const [j, rate] of other[0].entries()) {
          if (!j) continue;
          const [, hz, actions, ms, onboard, network] = second.find(
            (r) => r[1] === rate,
          );
          equal(ms, (1000 * number(actions)) / parseFloat(hz), page);
          check(other[1][j], onboard);
          check(other[2][j], network);
          equal(onboard, round((100 * byDevice["本机"]) / number(ms)), page);
          equal(network, round((100 * byDevice["异机"]) / number(ms)), page);
        }
      } else if (page === "annual-network/6") {
        // The native stacked bar stores the remainder as one row, with
        // one unrounded series per phase. Normalize against its own sum.
        assert.equal(other.length, 2, page);
        const rest = other[0]
          .slice(1)
          .map((name, i) => [name, other[1][i + 1]]);
        for (const [i, values] of [book.slice(1), rest].entries()) {
          const total = values.reduce((s, r) => s + number(r[1]), 0);
          equal(total, first.at(i ? -2 : -1)[1], page);
          for (const [phase, amount] of values) {
            const row = first.find((r) => r[0] === phase);
            check(amount, row[1]);
            equal(row[i + 2], round((100 * number(amount)) / total), page);
          }
        }
      } else assert.fail("Unverified chart " + page);
    }
  return stats;
}
