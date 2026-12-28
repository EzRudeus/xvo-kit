import test from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { PDF } from "@libpdf/core";
import { encryptPDF } from "@pdfsmaller/pdf-encrypt";
import { run } from "../src/kit/protection.js";
import { run as text } from "../src/kit/text.js";
test("PDF owner access and new open password", async () => {
  const src = await PDFDocument.create();
  src.addPage([320, 240]).drawText("XVO sample");
  src.addPage([320, 240]);
  const owner = "owner-test-123456",
    reader = "reader-test-123456",
    updated = "new-reader-12345";
  const bytes = await encryptPDF(await src.save(), reader, {
    ownerPassword: owner,
    algorithm: "AES-256",
  });
  const file = new File([bytes], "private.pdf");
  let out;
  const save = async (k, ...args) => {
    await run(
      k,
      args,
      [file],
      (b) => (out = b),
      () => true,
    );
    return PDF.load(new Uint8Array(await out.arrayBuffer()));
  };
  await assert.rejects(save(141, reader), /owner/);
  await assert.rejects(save(141, "wrong"), /owner/);
  assert.equal((await save(141, owner)).getPageCount(), 2);
  const changed = await save(143, owner, updated, updated);
  assert.equal(changed.authenticate(reader).authenticated, false);
  assert.equal(changed.authenticate(updated).authenticated, true);
  assert.equal(changed.getPageCount(), 2);
});
test("quartiles, repeated modes and missing values", async () => {
  const result = await text(173, ["1,1,2,2,50", "50"]);
  assert.deepEqual(result.modes, [1, 2]);
  assert.deepEqual(result.outliers, [50]);
  await assert.rejects(text(173, ["1,,2", "50"]));
});
