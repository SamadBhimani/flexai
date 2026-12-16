import test from "node:test";
import assert from "node:assert/strict";
import { footageError } from "./footage.mjs";
const clip = { name: "set.mp4", type: "video/mp4", size: 1024 };
test("accepts MP4 and MOV including missing browser MIME metadata", () => {
  assert.equal(footageError([clip]), "");
  assert.equal(footageError([{ ...clip, name: "SET.MOV", type: "" }]), "");
});
test("rejects multiple files, directories and empty drops", () => {
  assert.match(footageError([clip, clip]), /one video/);
  assert.match(footageError([]), /one video/);
});
test("rejects unsupported, oversized and empty files", () => {
  assert.match(
    footageError([{ ...clip, name: "image.jpg", type: "image/jpeg" }]),
    /MP4 or MOV/,
  );
  assert.match(
    footageError([{ ...clip, size: 150 * 1024 * 1024 + 1 }]),
    /150 MB/,
  );
  assert.match(footageError([{ ...clip, size: 0 }]), /empty/);
});
