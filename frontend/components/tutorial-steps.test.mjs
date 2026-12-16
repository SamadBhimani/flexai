import test from "node:test";
import assert from "node:assert/strict";
import {
  advanceTour,
  validTourIndex,
  tutorialSteps,
} from "./tutorial-steps.mjs";
test("invalid or outdated saved chapter positions recover to the start", () => {
  for (const value of [null, undefined, -1, 17, 999, NaN, "6", 2.5])
    assert.equal(validTourIndex(value), 0);
  assert.equal(validTourIndex(8), 8);
});
test("back and next never leave the tour and allow every chapter to be reached", () => {
  assert.equal(advanceTour(0, -1), 0);
  let step = 0;
  for (let i = 1; i < tutorialSteps.length; i++) {
    step = advanceTour(step, 1);
    assert.equal(step, i);
  }
  assert.equal(advanceTour(step, 1), tutorialSteps.length - 1);
  while (step > 0) step = advanceTour(step, -1);
  assert.equal(step, 0);
});
