import test from "node:test";
import assert from "node:assert/strict";
import { run as text } from "../src/kit/text.js";
import { run as data } from "../src/kit/extra.js";
test("binary Base64, Data URLs and URL-safe output preserve non-text bytes", async () => {
  const raw = Uint8Array.of(255, 254, 0, 1);
  const file = new File([raw], "bytes.bin");
  const url = await text(180, ["", "Data URL"], [file]);
  assert.equal(url, "data:application/octet-stream;base64,//4AAQ==");
  assert.equal(await text(180, ["", "URL-safe"], [file]), "__4AAQ");
  let blob;
  await text(181, [url, "Binary download"], [], (b) => {
    blob = b;
  });
  assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), raw);
  assert.equal(await text(181, ["SGk="]), "Hi");
});
test("hash a supplied file instead of stale textarea text", async () => {
  const file = new File(["abc"], "abc.txt");
  assert.equal(
    await text(186, ["ignored", "SHA-256"], [file]),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
});
test("CSV removes duplicate records and sorts by numeric value", async () => {
  assert.equal(
    await data(151, ["n,x\n2,a\n10,b\n2,a", "1", "Descending", "Remove", ""]),
    "n,x\r\n10,b\r\n2,a",
  );
});
test("schema inference considers all array entries", async () => {
  const schema = await data(166, ['[1,"a",1]']);
  assert.deepEqual(schema.items.anyOf, [
    { type: "number" },
    { type: "string" },
  ]);
});
