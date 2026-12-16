import test from "node:test";
import assert from "node:assert/strict";
import { setCoaching } from "./coaching.mjs";
const rep = (rom, duration, start = 0) => ({
  rom,
  start,
  end: start + duration,
});
const base = {
  reps: [],
  frames: 100,
  unreliable: 0,
  events: [],
  exercise: { name: "Standing curl", role: "curl" },
  view: "side",
  spec: { view: "side", cue: "Keep upper-arm movement intentional." },
};
test("late-set feedback cites observed range and timing changes with a next-set action", () => {
  const result = setCoaching({
    ...base,
    reps: [rep(100, 3), rep(100, 3), rep(60, 1), rep(60, 1)],
  });
  assert.ok(
    result.some(
      (x) => x.observation.includes("100°") && x.observation.includes("60°"),
    ),
  );
  assert.ok(
    result.some(
      (x) => x.observation.includes("3.0 s") && x.observation.includes("1.0 s"),
    ),
  );
  assert.ok(result.every((x) => x.action.length > 20));
});
test("sustained curl drift produces a specific conditional improvement and timestamp", () => {
  const result = setCoaching({
    ...base,
    reps: [rep(90, 2)],
    events: [{ code: "arm-drift", time: 4.25 }],
  });
  assert.ok(
    result.some(
      (x) =>
        x.observation.includes("4.3 s") && x.action.includes("strict curl"),
    ),
  );
});
test("poor tracking prioritizes recording advice and withholds specific form corrections", () => {
  const result = setCoaching({
    ...base,
    reps: [rep(90, 2)],
    unreliable: 70,
    events: [{ code: "arm-drift", time: 2 }],
  });
  assert.match(result[0].observation, /70 of 100/);
  assert.ok(!result.some((x) => x.title.includes("upper-arm")));
});
test("no measured reps yields recording instructions rather than invented technique feedback", () => {
  const result = setCoaching(base);
  assert.equal(result.length, 1);
  assert.match(result[0].observation, /cannot check your form yet/);
});
test("a clear consistent set gets qualified positive feedback", () => {
  const result = setCoaching({
    ...base,
    reps: [rep(90, 2), rep(92, 2), rep(91, 2), rep(90, 2)],
  });
  assert.equal(result.length, 1);
  assert.match(result[0].title, /Perfect form — visible checks/);
  assert.match(result[0].observation, /does not check every part/);
});

test("positive form feedback is withheld for unclear, short, wrong-view and flagged sets", () => {
  const reps = [rep(90, 2), rep(90, 2), rep(90, 2), rep(90, 2)];
  for (const changes of [
    { unreliable: 1 },
    { reps: reps.slice(0, 2) },
    { view: "front" },
    { frames: 0 },
    { spec: null },
    { events: [{ code: "arm-drift", time: 2 }] },
  ]) {
    const result = setCoaching({ ...base, reps, ...changes });
    assert.ok(!result.some((x) => x.title.includes("Perfect form")));
  }
});
test("a visible issue says what changed and how to fix it in simple words", () => {
  const [item] = setCoaching({
    ...base,
    reps: [rep(90, 2)],
    events: [{ code: "arm-drift", time: 3 }],
  });
  assert.equal(item.title, "Your upper arms moved");
  assert.match(item.observation, /3.0 s/);
  assert.match(item.action, /keep your upper arms steady/);
  assert.match(item.action, /less weight/);
});
test("visible issues can still be reported when no complete rep was counted", () => {
  const result = setCoaching({
    ...base,
    events: [{ code: "arm-drift", time: 3 }],
  });
  assert.ok(result.some((x) => x.title === "Your upper arms moved"));
  assert.ok(!result.some((x) => x.title.includes("Perfect")));
});
test("brief tracking gaps do not suppress measured rep feedback", () => {
  const result = setCoaching({
    ...base,
    frames: 129,
    unreliable: 9,
    reps: [rep(90, 2), rep(92, 2), rep(91, 2)],
  });
  assert.equal(result[0].title, "What I could check");
  assert.match(result[0].observation, /3 full reps counted/);
  assert.match(result[0].observation, /91°/);
  assert.match(result[0].observation, /2.0 seconds/);
  assert.ok(result.some((x) => x.title === "Keep your body in view"));
  assert.ok(!result.some((x) => x.title.includes("Perfect")));
});
