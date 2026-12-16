import test from "node:test";
import assert from "node:assert/strict";
import { CalibratedCounter, AnalysisEngine, measurePose } from "./engine.mjs";
import { specFor, EXTRA_EXERCISES } from "./exercises.mjs";
import {
  RecognitionBuffer,
  classifierFeatures,
  softmax,
} from "./recognition.mjs";
function feed(c, values, t = 0, quality = 1, calibration = false) {
  for (const v of values)
    for (let i = 0; i < 12; i++) {
      c.sample(v, quality, t, calibration);
      t += 0.05;
    }
  return t;
}
function calibrated(low = 50, high = 165, home = "high", min = 12) {
  const c = new CalibratedCounter(min);
  feed(
    c,
    home === "high"
      ? [high, high, low, low, high]
      : [low, low, high, high, low],
    0,
    1,
    true,
  );
  assert.ok(c.calibrate().calibration);
  return c;
}
test("calibration excludes warm-up motion and rejects a static/noisy range", () => {
  const c = new CalibratedCounter();
  feed(c, [160, 161, 160, 162], 0, 1, true);
  assert.ok(c.calibrate().error);
  assert.equal(c.reps.length, 0);
});
test("counts a complete personally calibrated flexion cycle once", () => {
  const c = calibrated();
  feed(c, [165, 165, 100, 50, 50, 100, 165, 165], 4);
  assert.equal(c.reps.length, 1);
  assert.ok(c.reps[0].rom > 90);
});
test("supports extension movements starting in flexion", () => {
  const c = calibrated(55, 150, "low");
  feed(c, [55, 55, 95, 150, 150, 95, 55, 55], 4);
  assert.equal(c.reps.length, 1);
});
test("partial reps and midrange noise cannot become completed reps", () => {
  const c = calibrated();
  feed(c, [165, 110, 90, 100, 120, 165], 4);
  assert.equal(c.reps.length, 0);
});
test("occlusion interrupts rather than joining two halves of a rep", () => {
  const c = calibrated();
  let t = feed(c, [165, 50], 4);
  t = feed(c, [50, 50], t, 0.2);
  feed(c, [165, 165], t);
  assert.equal(c.reps.length, 0);
});
test("clock discontinuities cannot count a rep", () => {
  const c = calibrated();
  feed(c, [165, 50], 4);
  feed(c, [165], 1);
  assert.equal(c.reps.length, 0);
});
test("small calibrated calf range is distinct from calibration jitter", () => {
  const c = calibrated(95, 104, "low", 5);
  feed(c, [95, 95, 104, 104, 95, 95], 4);
  assert.equal(c.reps.length, 1);
});
test("unsupported hand movement has no invented analysis rule", () => {
  const e = { role: "wrist", name: "Wrist curl" };
  assert.equal(specFor(e), null);
  assert.equal(
    new AnalysisEngine(e, "side").update([], 640, 480, 0).reliable,
    false,
  );
});
test("all added movement choices have real measurement rules", () => {
  for (const e of EXTRA_EXERCISES) assert.ok(specFor(e)?.signal);
});
test("missing/offscreen joints are unreliable and never produce an angle", () => {
  const s = specFor({ role: "curl" });
  assert.equal(measurePose([], s, 640, 480).visibility, 0);
});
test("multiple people suspend measurement even when joints look visible", () => {
  const e = new AnalysisEngine({ role: "curl", name: "Curl" }, "side");
  assert.match(e.update([], 640, 480, 1, 2).status, /Multiple people/);
  assert.equal(e.counter.reps.length, 0);
});
test("feature extraction requires real xyz coordinates", () => {
  assert.equal(classifierFeatures([]), null);
  assert.equal(classifierFeatures(Array(33).fill({ x: 0.5, y: 0.5 })), null);
});
test("recognition abstains on ambiguous logits and requires repeated evidence", () => {
  const b = new RecognitionBuffer();
  assert.equal(b.accept([0, 0, 0], ["a", "b", "c"]).label, null);
  assert.equal(b.accept([8, 0, 0], ["a", "b", "c"]).label, null);
  assert.equal(b.accept([8, 0, 0], ["a", "b", "c"]).label, null);
  assert.equal(b.accept([8, 0, 0], ["a", "b", "c"]).label, "a");
  assert.equal(b.accept([0, 0, 0], ["a", "b", "c"]).label, null);
});
test("probabilities derive from logits rather than invented accuracy", () => {
  const p = softmax([1, 2, 3]);
  assert.ok(Math.abs(p.reduce((a, b) => a + b, 0) - 1) < 1e-10);
  assert.ok(p[2] > p[1]);
});
test("bad visibility clears the entire classification window", () => {
  const b = new RecognitionBuffer();
  b.frames = [{ t: 1 }];
  b.add([], 2);
  assert.equal(b.frames.length, 0);
  assert.equal(b.window(), null);
});

test("recorded landmark preprocessing matches the upstream NumPy representation", async () => {
  const { readFile } = await import("node:fs/promises");
  const f = JSON.parse(
    await readFile(
      new URL("./fixtures/recorded-curl.json", import.meta.url),
      "utf8",
    ),
  );
  let max = 0;
  for (let t = 0; t < f.frames.length; t++) {
    const actual = classifierFeatures(f.frames[t]);
    assert.equal(actual.length, 286);
    for (let i = 0; i < 286; i++)
      max = Math.max(max, Math.abs(actual[i] - f.features[t][i]));
  }
  assert.ok(max < 0.00003, `Feature conversion drift: ${max}`);
});

test("a recorded curl clip passes calibration and produces a complete measured cycle", async () => {
  const { readFile } = await import("node:fs/promises");
  const f = JSON.parse(
    await readFile(
      new URL("./fixtures/recorded-curl.json", import.meta.url),
      "utf8",
    ),
  );
  const e = new AnalysisEngine({ name: "Barbell curl", role: "curl" }, "side");
  e.beginCalibration();
  f.clipFrames.forEach((l, i) => e.update(l, 640, 480, i / 30, 1));
  assert.ok(e.finishCalibration().calibration);
  f.clipFrames.forEach((l, i) => e.update(l, 640, 480, 10 + i / 30, 1));
  assert.equal(e.summary().reps, 1);
  assert.ok(e.summary().medianRom > 100);
});

function curlPose(elbowAngle = 165, armAngle = 0, visibility = 1) {
  const l = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
    visibility: 0,
  }));
  const a = (armAngle * Math.PI) / 180,
    p = (elbowAngle * Math.PI) / 180;
  const s = { x: 0.35, y: 0.25, z: 0, visibility },
    e = {
      x: 0.35 + 0.2 * Math.sin(a),
      y: 0.25 + 0.2 * Math.cos(a),
      z: 0,
      visibility,
    };
  const u = [(s.x - e.x) / 0.2, (s.y - e.y) / 0.2];
  const w = {
    x: e.x + 0.15 * (Math.cos(p) * u[0] - Math.sin(p) * u[1]),
    y: e.y + 0.15 * (Math.sin(p) * u[0] + Math.cos(p) * u[1]),
    z: 0,
    visibility,
  };
  l[11] = s;
  l[13] = e;
  l[15] = w;
  l[23] = { x: 0.35, y: 0.7, z: 0, visibility };
  return l;
}
test("strict-curl feedback requires sustained drift relative to personal calibration", () => {
  const e = new AnalysisEngine({ role: "curl", name: "Standing curl" }, "side");
  e.beginCalibration();
  let t = 0;
  for (const a of [165, 60, 165])
    for (let i = 0; i < 20; i++) {
      e.update(curlPose(a), 1, 1, t);
      t += 0.05;
    }
  assert.ok(e.finishCalibration().calibration);
  let r = e.update(curlPose(120, 40), 1, 1, t + 0.1);
  assert.ok(!r.feedback.some((f) => f.code === "arm-drift"));
  for (let i = 1; i <= 16; i++)
    r = e.update(curlPose(120, 40), 1, 1, t + 0.1 + i * 0.05);
  assert.ok(r.feedback.some((f) => f.code === "arm-drift"));
  assert.match(
    r.feedback.find((f) => f.code === "arm-drift").text,
    /If a strict variation/,
  );
});
test("unreliable landmarks produce a tracking warning, not a fabricated technique correction", () => {
  const e = new AnalysisEngine({ role: "curl", name: "Standing curl" }, "side");
  e.beginCalibration();
  let t = 0;
  for (const a of [165, 60, 165])
    for (let i = 0; i < 20; i++) {
      e.update(curlPose(a), 1, 1, t);
      t += 0.05;
    }
  e.finishCalibration();
  let r;
  for (let i = 0; i < 30; i++)
    r = e.update(curlPose(60, 60, 0.2), 1, 1, t + i * 0.05);
  assert.ok(r.feedback.some((f) => f.code === "visibility"));
  assert.ok(!r.feedback.some((f) => f.code === "arm-drift"));
  assert.equal(r.reliable, false);
});

test("a hidden hip cannot supply an upper-arm or torso correction reference", () => {
  const l = curlPose();
  l[23].visibility = 0;
  const m = measurePose(l, specFor({ role: "curl" }), 1, 1);
  assert.ok(Number.isFinite(m.value));
  assert.equal(m.upper, null);
  assert.equal(m.torso, null);
});
