import test from "node:test";
import assert from "node:assert/strict";
import {
  clipBounds,
  cropBox,
  uniqueName,
  convert,
  route,
} from "../src/logic.js";
test("landscape to portrait stays within source", () => {
  assert.deepEqual(cropBox(1920, 1080, 1), [420, 0, 1080, 1080]);
  for (const ratio of [9 / 16, 16 / 9, 413 / 531, 1]) {
    const [x, y, w, h] = cropBox(1200, 1600, ratio, 2, 100, 100);
    assert(x >= 0 && y >= 0 && x + w <= 1200 && y + h <= 1600);
  }
});
test("valid clip and invalid time ranges", () => {
  assert.deepEqual(clipBounds("0", "3.25", 4), [0, 3.25]);
  for (const [a, b] of [
    [2, 2],
    [-1, 1],
    [0, 8],
    ["", 2],
    [0, "x"],
  ])
    assert.throws(() => clipBounds(a, b, 5));
});
test("file routing preserves mixed batches", () => {
  const f = (name) => ({ name, type: "" });
  assert.equal(route([f("a.mp4")]), "trim");
  assert.equal(route([f("a.pdf"), f("b.png")]), "zip");
  assert.equal(route([f("X.zip")]), "unzip");
  assert.equal(route([f("x.pdf"), f("Y.pdf")]), "merge");
});
test("matching output names get a suffix", () => {
  const names = new Set();
  assert.equal(uniqueName(names, "a.png"), "a.png");
  assert.equal(uniqueName(names, "A.png"), "A-2.png");
});
test("Unicode codecs and text utilities", () => {
  for (const id of ["url", "base"])
    assert.equal(
      convert(id, convert(id, "咖啡 🐈", "encode"), "decode"),
      "咖啡 🐈",
    );
  assert.equal(convert("clean", " hi   world\n\n bye "), "hi world\nbye");
  assert.equal(convert("sort", "20\n3\n1", "asc"), "1\n3\n20");
  assert.match(convert("color", "#ff0000"), /hsl\(0, 100%, 50%\)/);
});
import { wav } from "../src/audio.js";
test("PCM trim and gain clamp", async () => {
  const v = new DataView(
    await wav(
      {
        sampleRate: 4,
        length: 4,
        numberOfChannels: 1,
        getChannelData: () => [0, -1, 0.25, 0],
      },
      0.25,
      0.75,
      2,
    ).arrayBuffer(),
  );
  assert.equal(v.getUint32(40, true), 4);
  assert.equal(v.getInt16(44, true), -32768);
  assert.equal(v.getInt16(46, true), 16384);
});
