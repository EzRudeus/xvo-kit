import test from "node:test";
import assert from "node:assert/strict";
import { identify } from "../src/kit/file-kind.js";

test("extensionless and renamed recordings get video actions", async () => {
  const file = new File([new Uint8Array([26, 69, 223, 163])], "capture.bin");
  assert.deepEqual(await identify(file), ["trim", "WebM / Matroska"]);
  assert.deepEqual(await identify(new File(["....ftypisom"], "note.txt")), [
    "trim",
    "MP4",
  ]);
});
test("audio, documents and images keep their own tools", async () => {
  for (const [data, expected] of [
    ["....ftypavif", "image"],
    ["....ftypM4A ", "atrim"],
    ["RIFF....WAVE", "atrim"],
    ["%PDF-1.7", "split"],
  ]) {
    assert.equal((await identify(new File([data], "input")))[0], expected);
  }
  assert.equal(await identify(new File(["PK\x03\x04"], "work.docx")), null);
  assert.equal(await identify(new File(["hello"], "test.txt")), null);
});
