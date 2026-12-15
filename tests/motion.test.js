import test from "node:test";
import assert from "node:assert/strict";
import {
  springState,
  crankState,
  factoryState,
  sceneSVG,
  scenes,
} from "../shared/motion.js";
import { Store } from "../server/core/store.js";
import {
  attentionMatrix,
  fourierValue,
  optimizerPath,
  raySamples,
  registrationState,
  stereoTargets,
} from "../shared/motion-lab.js";
import {
  backpropChain,
  blurProfile,
  causalRow,
  projectPlane,
  quantileSamples,
  slitIntensity,
} from "../shared/motion-research.js";
test("optics models preserve transmittance and recover distance and rigid alignment", () => {
  const { samples, remaining } = raySamples(1.25);
  assert.ok(
    Math.abs(samples.reduce((sum, s) => sum + s.weight, remaining) - 1) < 1e-12,
  );
  assert.equal(raySamples(0).remaining, 1);
  for (const baseline of [0.06, 0.24, 0.56])
    assert.ok(
      stereoTargets(baseline).every(
        (p) => Math.abs(p.depth - p.recovered) < 1e-12,
      ),
    );
  assert.ok(registrationState(0).rmse > registrationState(0.5).rmse);
  assert.ok(registrationState(1).rmse < 1e-12);
});
test("attention probabilities, quadratic descent and Fourier odd harmonics use the documented math", () => {
  const cold = attentionMatrix(0.35),
    hot = attentionMatrix(2.35);
  for (const row of [...cold, ...hot])
    assert.ok(Math.abs(row.weights.reduce((a, b) => a + b) - 1) < 1e-12);
  assert.ok(Math.max(...cold[0].weights) > Math.max(...hot[0].weights));
  const walk = optimizerPath(0);
  assert.ok(walk.every(({ loss }, i) => i === 0 || loss <= walk[i - 1].loss));
  assert.ok(optimizerPath(0.74).at(-1).loss < walk.at(-1).loss);
  assert.equal(fourierValue(0, 8), 0);
  assert.ok(Math.abs(fourierValue(0.48, 8) + fourierValue(-0.48, 8)) < 1e-12);
});
test("sampling inverts a proper CDF and projected lines stay straight", () => {
  const { cdf, samples } = quantileSamples(32);
  assert.equal(cdf[0], 0);
  assert.equal(cdf.at(-1), 1);
  for (let i = 0; i < samples.length; i++) {
    const pos = samples[i] * (cdf.length - 1);
    const cell = Math.floor(pos);
    const q = cdf[cell] + (pos - cell) * (cdf[cell + 1] - cdf[cell]);
    assert.ok(Math.abs(q - (i + 0.5) / samples.length) < 1e-12);
  }
  for (const angle of [-45, 0, 35, 65]) {
    const [a, b, c] = [-1, 0, 1].map((x) => projectPlane(x, 0.4, angle));
    assert.ok(
      Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) <
        1e-12,
    );
  }
});
test("causal softmax sums to one and backprop agrees with finite differences", () => {
  for (let cursor = 0; cursor < 6; cursor++) {
    const visible = Math.min(cursor + 1, 4);
    const row = causalRow(1, cursor, 4);
    assert.ok(row.slice(visible).every((v) => v === 0));
    assert.ok(Math.abs(row.reduce((sum, v) => sum + v, 0) - 1) < 1e-12);
  }
  const weight = 1.35;
  const chain = backpropChain(weight);
  const run = (input) => {
    for (let step = 0; step < 6; step++) input = Math.tanh(input * weight);
    return input;
  };
  const delta = 1e-5;
  const t = chain.nodes[0];
  assert.ok(
    Math.abs(
      chain.gradients[0] - (run(t + delta) - run(t - delta)) / (2 * delta),
    ) < 1e-8,
  );
});
test("normalized Gaussian attenuates high frequencies and two-slit fringe spacing follows wavelength", () => {
  const fine = blurProfile(0.5),
    broad = blurProfile(4);
  assert.ok(Math.abs(broad.kernel.reduce((sum, v) => sum + v, 0) - 1) < 1e-12);
  assert.deepEqual(broad.kernel, [...broad.kernel].reverse());
  const roughness = (points) =>
    points
      .slice(4, 26)
      .reduce((sum, v, i) => sum + Math.abs(v - points[i + 3]), 0);
  assert.ok(roughness(broad.out) < roughness(fine.out));
  const firstDark = (nm) => 1500 * Math.tan(Math.asin((nm * 1e-9) / 0.0005));
  for (const nm of [410, 545, 690]) {
    assert.equal(slitIntensity(0, nm), 1);
    assert.ok(slitIntensity(firstDark(nm), nm) < 1e-12);
  }
  assert.ok(firstDark(690) > firstDark(410));
});
test("damped oscillator satisfies initial conditions, energy decay and undamped conservation", () => {
  assert.deepEqual(springState(0, 0.7), { x: 1, v: -0, energy: 4.5 });
  let last = 4.5;
  for (let t = 0; t < 20; t += 0.01) {
    const s = springState(t, 0.7);
    assert.ok(s.energy <= last + 1e-9);
    last = s.energy;
    assert.ok(Math.abs(springState(t, 0).energy - 4.5) < 1e-10);
  }
});
test("slider-crank conserves rod length and exact stroke, factory derives outputs from event times", () => {
  for (let t = 0; t < 12; t += 0.03) {
    const s = crankState(t, 3);
    assert.ok(Math.abs(Math.hypot(s.slider - s.pin.x, s.pin.y) - 3) < 1e-10);
  }
  assert.equal(crankState(0, 3).slider, 4);
  assert.equal(crankState(Math.PI / 1.5, 3).slider, 2);
  assert.equal(factoryState(4.79).completed, 0);
  assert.equal(factoryState(4.81).completed, 1);
  const s = factoryState(20, 0.4);
  assert.ok(s.queues[1] > 0);
  assert.equal(s.completed, s.jobs.filter((j) => j.stages[2].end <= 20).length);
  assert.equal(factoryState(4, 0.8, [2, 3, 1]).completed, 0);
  assert.equal(factoryState(6, 0.8, [2, 3, 1]).completed, 1);
  assert.match(
    sceneSVG("factory", 8.2, {
      labels: ["采集", "复核", "归档"],
      durations: [2, 3, 1],
    }),
    /复核 3\.0s/,
  );
});
test("all motion snapshots are deterministic, bounded and accepted as inert SVG assets", async () => {
  const checker = new Store("/tmp/vn-motion-check-unused");
  for (const scene of scenes)
    for (const value of [
      scene.parameter.min,
      scene.parameter.value,
      scene.parameter.max,
    ]) {
      const svg = sceneSVG(scene.id, 1.6, { [scene.parameter.key]: value });
      assert.equal(
        svg,
        sceneSVG(scene.id, 1.6, { [scene.parameter.key]: value }),
      );
      assert.ok(!/NaN|Infinity|undefined/.test(svg));
      assert.ok(svg.length < 120000);
      assert.equal(
        await checker.checkAsset("snapshot.svg", Buffer.from(svg)),
        "image/svg+xml",
      );
    }
});

test("publication plates use the selected model state and survive SVG asset validation", async () => {
  const { publicationFigure } = await import("../shared/motion-figure.js");
  const checker = new Store("/tmp/vn-figure-check-unused");
  for (const s of scenes) {
    const svg = publicationFigure(s.id, s.snapshotTime ?? 1.6);
    assert.equal(
      await checker.checkAsset("figure.svg", Buffer.from(svg)),
      "image/svg+xml",
    );
    assert.doesNotMatch(svg, /undefined|NaN|Infinity/);
  }
  const masked = publicationFigure("mask", 1.6);
  for (const weight of causalRow(1, 1, 4).slice(0, 2))
    assert.ok(masked.includes(weight.toFixed(3)));
  assert.equal(masked.split(">屏蔽<").length - 1, 4);
  const ray = publicationFigure("rayfield", 1.6);
  assert.ok(ray.includes(raySamples(1.15).samples[8].remaining.toFixed(3)));
});
