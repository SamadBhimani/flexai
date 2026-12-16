import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { AnalysisEngine } from "./engine.mjs";
import { finishUploadedVideo } from "./uploaded.mjs";
const fixture = JSON.parse(
  await readFile(
    new URL("./fixtures/recorded-curl.json", import.meta.url),
    "utf8",
  ),
);
function prepare(frames) {
  const engine = new AnalysisEngine(
    { name: "Barbell curl", role: "curl" },
    "side",
  );
  engine.beginCalibration();
  const samples = frames.map((landmarks, i) => ({
    landmarks,
    time: i / 30,
    people: 1,
  }));
  samples.forEach((s) =>
    engine.update(s.landmarks, 640, 480, s.time, s.people),
  );
  return { engine, samples };
}
test("uploaded recorded curl calibrates and counts automatically using cached poses", () => {
  const { engine, samples } = prepare(fixture.clipFrames);
  const result = finishUploadedVideo(engine, samples, 640, 480);
  assert.ok(result.calibration);
  assert.equal(result.reps.length, 1);
  assert.equal(result.summary.frames, samples.length); // No calibration pass double-counting.
  assert.equal(result.summary.reps, 1);
  assert.ok(result.summary.coaching.length);
});
test("static uploaded footage finishes with useful feedback and no invented reps", () => {
  const { engine, samples } = prepare(
    Array.from({ length: 100 }, () => fixture.clipFrames[0]),
  );
  const result = finishUploadedVideo(engine, samples, 640, 480);
  assert.equal(result.calibration, null);
  assert.equal(result.reps.length, 0);
  assert.ok(
    result.summary.coaching.some(
      (x) => x.title === "Not enough clear movement",
    ),
  );
  assert.ok(
    !result.summary.coaching.some((x) =>
      /Set your movement range first/.test(x.action),
    ),
  );
});
test("empty or completely obscured uploads finish without a crash or positive grade", () => {
  for (const frames of [[], Array.from({ length: 100 }, () => undefined)]) {
    const { engine, samples } = prepare(frames);
    const result = finishUploadedVideo(engine, samples, 640, 480);
    assert.equal(result.reps.length, 0);
    assert.ok(
      !result.summary.coaching.some((x) => x.title.includes("Perfect")),
    );
  }
});
