import { chromium } from "playwright-core";
import { PDFDocument } from "pdf-lib";
import { Input, BufferSource, ALL_FORMATS } from "mediabunny";
import assert from "node:assert/strict";
import fs from "node:fs";
const base = process.env.KIT_URL || "http://localhost:5196/";
const browser = await chromium.launch({ channel: "chrome" });
const file = fs.readFileSync(process.env.KIT_SOUND);
const doc = await PDFDocument.create();
doc.addPage([400, 300]);
doc.addPage([600, 400]);
const source = Buffer.from(await doc.save());
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      viewport: { width: mobile ? 375 : 1400, height: 850 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    p.setDefaultTimeout(30000);
    p.on("pageerror", (e) => {
      console.log(e.message);
      process.exitCode = 1;
    });
    await p.goto(base + "#home");
    await p.click('[aria-label="Toggle navigation"]');
    assert.equal(await p.locator(".sections a").count(), 12);
    await p.locator(".sections a").last().click();
    await p.waitForSelector(".banner");
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    console.log("menu", mobile);
    const result = async () => {
      await p.click("#run");
      await p.waitForFunction(() => !document.querySelector("#run").disabled);
      assert.match(await p.innerText("#status"), /^Done/);
      return Buffer.from(
        await p
          .locator("#out a")
          .first()
          .evaluate(async (a) => [
            ...new Uint8Array(await (await fetch(a.href)).arrayBuffer()),
          ]),
      );
    };
    await p.goto(base + "#pdf-editor");
    await p.setInputFiles("#files", {
      name: "sample.pdf",
      mimeType: "application/pdf",
      buffer: source,
    });
    await p.waitForFunction(
      () => document.querySelector(".paper canvas")?.width === 800,
    );
    await p.fill("#arg0", "Edited");
    await p.click(".paper canvas");
    await p.waitForSelector("#editInfo:has-text('1 placed')");
    await p.click("#nextPage");
    await p.click("#rotatePage");
    await p.fill("#order", "2,1");
    const edited = await PDFDocument.load(await result());
    assert.equal(edited.getPage(0).getRotation().angle, 90);
    assert.equal(edited.getPage(0).getWidth(), 600);
    assert.ok(edited.getPage(1).node.Contents());
    console.log("PDF edits", mobile);
    await p.goto(base + "#video-converter");
    let mp4;
    for (const [format, name] of [
      ["video/mp4", "a.webm"],
      ["video/webm", "a.mp4"],
      ["audio/mpeg", "a.webm"],
      ["audio/wav", "a.mp4"],
    ]) {
      await p.setInputFiles("#files", {
        name,
        mimeType: name.endsWith("mp4") ? "video/mp4" : "video/webm",
        buffer: name.endsWith("mp4") ? mp4 : file,
      });
      await p.waitForSelector(".editor:not([hidden])");
      await p.selectOption("#container", format);
      const bytes = await result();
      if (format === "video/mp4") mp4 = bytes;
      const input = new Input({
        formats: ALL_FORMATS,
        source: new BufferSource(bytes),
      });
      const duration = await input.computeDuration();
      const track = await input.getPrimaryVideoTrack();
      const sound = await input.getPrimaryAudioTrack();
      console.log(mobile, format, duration, track?.codec, sound?.codec);
      assert.ok(duration > 1 && duration < 2);
      assert.ok(sound);
      assert.equal(!!track, format.startsWith("video"));
      assert.equal(
        (await input.getFormat()).name
          .toLowerCase()
          .includes(
            format.split("/")[1] === "mpeg" ? "mp3" : format.split("/")[1],
          ),
        true,
      );
      input.dispose();
    }
    await p.close();
  }
} finally {
  await browser.close();
}
