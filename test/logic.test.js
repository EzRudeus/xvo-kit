import test from "node:test";
import assert from "node:assert/strict";
import { pageRange, contrast } from "../src/logic.js";
test("PDF extraction order and validation", () => {
  assert.deepEqual(pageRange("3, 1-2", 3), [2, 0, 1]);
  assert.deepEqual(pageRange("", 3), [0, 1, 2]);
  assert.throws(() => pageRange("5", 3));
  assert.throws(() => pageRange("4-1", 5));
});
test("WCAG contrast", () => {
  assert.equal(contrast("#000000", "#ffffff"), 21);
  assert.equal(contrast("#bcf76a", "#bcf76a"), 1);
  assert.ok(contrast("#bcf76a", "#0b0d10") > 7);
});
