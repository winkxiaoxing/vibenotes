// Single source for both template examples and replaceable working drafts.
import { deck } from "./board.js";
import { service, curator } from "./reviews.js";
import { city, network } from "./annual.js";
import { spectral, arm } from "./defenses.js";
import { exportPlates } from "./figures.js";
await exportPlates();
const requested = process.argv.slice(2);
for (const report of [service, curator, city, network, spectral, arm]) {
  if (!requested.length || requested.includes(report.id)) await deck(report);
}
