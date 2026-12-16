import test from "node:test";
import assert from "node:assert/strict";
import { angle, RepCounter, measurement } from "./rep-engine.mjs";
test("angle respects frame aspect ratio", () => {
  assert.equal(
    angle({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 }, 1920, 1080),
    90,
  );
  assert.equal(angle({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 1 }), null);
});
function samples(counter, values, visibility = 1, start = 0) {
  let t = start;
  for (const value of values)
    for (let i = 0; i < 10; i++) {
      counter.sample(value, visibility, t);
      t += 0.05;
    }
  return t;
}
test("complete curl cycle counts once", () => {
  const c = new RepCounter("curl");
  samples(c, [170, 120, 50, 50, 120, 170, 170]);
  assert.equal(c.reps.length, 1);
  assert.ok(c.reps[0].rom > 80);
});
test("static pose never counts", () => {
  const c = new RepCounter("squat");
  samples(c, Array(40).fill(160));
  assert.equal(c.reps.length, 0);
});
test("low visibility cannot count", () => {
  const c = new RepCounter("curl");
  samples(c, [170, 50, 170], 0.3);
  assert.equal(c.reps.length, 0);
});
test("occlusion breaks cycle continuity", () => {
  const c = new RepCounter("curl");
  let t = samples(c, [170, 50]);
  t = samples(c, [50], 0, t);
  samples(c, [170], 1, t);
  assert.equal(c.reps.length, 0);
});
test("lateral raise uses inverted thresholds", () => {
  const c = new RepCounter("lateral");
  samples(c, [10, 50, 100, 100, 50, 10, 10]);
  assert.equal(c.reps.length, 1);
});
test("noisy middle angles do not count", () => {
  const c = new RepCounter("curl");
  samples(c, [170, 110, 100, 120, 110, 170]);
  assert.equal(c.reps.length, 0);
});
test("missing landmarks are rejected", () => {
  assert.equal(measurement([], "curl", 640, 480).visibility, 0);
});
