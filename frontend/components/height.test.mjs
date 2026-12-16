import test from "node:test";
import assert from "node:assert/strict";
import { heightParts, heightCm } from "./height.mjs";
test("feet and inches round trip to existing centimeter storage", () => {
  assert.equal(heightCm("5", "10"), 177.8);
  assert.deepEqual(heightParts(177.8), { feet: "5", inches: "10" });
  assert.deepEqual(heightParts(182.88), { feet: "6", inches: "0" });
  assert.equal(heightCm("", ""), null);
  assert.deepEqual(heightParts(null), { feet: "", inches: "" });
});
