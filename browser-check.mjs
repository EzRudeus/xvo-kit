import { tools } from "./src/kit/registry.js";
import { wav } from "./src/audio.js";
import fs from "node:fs";
import { chromium } from "playwright-core";
import { PDFDocument } from "pdf-lib";
import Zip from "jszip";
import assert from "node:assert/strict";
import { tool } from "./src/tools.js";
const browser = await chromium.launch({ channel: "chrome" });
const base = process.env.KIT_URL || "http://localhost:5196/";
try {
  const page = await browser.newPage(
    process.env.KIT_MOBILE
      ? {
          viewport: { width: 375, height: 812 },
          isMobile: true,
          hasTouch: true,
        }
      : { viewport: { width: 1440, height: 900 } },
  );
  page.setDefaultTimeout(25000);
  const errors = [];
  page.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  await page.addScriptTag({
    path: "node_modules/fix-webm-duration/fix-webm-duration.js",
  });
  const data = await page.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 320;
    c.height = 240;
    document.body.append(c);
    const ctx = c.getContext("2d");
    const stream = c.captureStream(0);
    const rec = new MediaRecorder(stream, {
      mimeType: "video/webm;codecs=vp8",
    });
    const chunks = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    const done = new Promise((r) => (rec.onstop = r));
    rec.start();
    for (let i = 0; i < 28; i++) {
      ctx.fillStyle = i % 2 ? "#129acc" : "#aae392";
      ctx.fillRect(0, 0, 320, 240);
      stream.getVideoTracks()[0].requestFrame();
      await new Promise((r) => setTimeout(r, 50));
    }
    rec.stop();
    await done;
    const movie = await window.ysFixWebmDuration(
      new Blob(chunks, { type: "video/webm" }),
      1450,
      { logger: false },
    );
    return {
      movie: [...new Uint8Array(await movie.arrayBuffer())],
      image: c.toDataURL().split(",")[1],
    };
  });
  const video = {
    name: "clip.webm",
    buffer: process.env.KIT_VIDEO
      ? fs.readFileSync(process.env.KIT_VIDEO)
      : Buffer.from(data.movie),
    mimeType: "video/webm",
  };
  const photo = {
    name: "photo.png",
    mimeType: "image/png",
    buffer: Buffer.from(data.image, "base64"),
  };
  const doc = await PDFDocument.create();
  doc.addPage([140, 200]);
  const pdf = {
    name: "test.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await doc.save()),
  };
  const archive = new Zip();
  archive.file("fixture.txt", "hello");
  const zip = {
    name: "test.zip",
    mimeType: "application/zip",
    buffer: await archive.generateAsync({ type: "nodebuffer" }),
  };
  const audio = {
    name: "tone.wav",
    mimeType: "audio/wav",
    buffer: Buffer.from(
      await wav(
        {
          sampleRate: 8000,
          length: 8000,
          numberOfChannels: 1,
          getChannelData: () =>
            Float32Array.from(
              { length: 8000 },
              (_, i) => 0.25 * Math.sin(i / 10),
            ),
        },
        0,
        1,
        1,
      ).arrayBuffer(),
    ),
  };
  const inputs = {
    ...Object.fromEntries(
      tool.filter((t) => t.group === "Media").map((t) => [t.id, video]),
    ),
    atrim: audio,
    wav: audio,
    gain: audio,
    image: [photo, photo],
    album: [photo, photo],
    crop: photo,
    passport: photo,
    trim: video,
    mute: video,
    vcrop: video,
    still: video,
    split: pdf,
    merge: [pdf, pdf],
    rotate: pdf,
    zip: [pdf, photo],
    hash: photo,
    unzip: zip,
  };
  await page.goto(base + "#all");
  await page.waitForSelector(".card");
  assert.equal(await page.locator(".card").count(), tools.length);
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 840 });
    await page.waitForFunction((width) => innerWidth === width, width);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(
      () => document.documentElement.scrollWidth <= innerWidth,
    );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      String(width),
    );
  }
  if (process.env.KIT_MOBILE)
    await page.setViewportSize({ width: 375, height: 812 });
  for (const { id, name } of tool) {
    await page.goto(base + "#" + id);
    await page
      .getByRole("heading", {
        name: id === "diff" ? "Diff Checker" : name,
        exact: true,
      })
      .waitFor();
    if (inputs[id]) await page.locator("#files").setInputFiles(inputs[id]);
    if (await page.locator(".editor").count())
      await page.waitForSelector(".editor:not([hidden])").catch(async (e) => {
        console.log(
          await page.innerText("#status"),
          await page
            .locator("video")
            .evaluate((v) => [v.duration, v.readyState, v.error?.message]),
        );
        throw e;
      });
    if (id === "vcrop") await page.selectOption("#ratio", "1/1");
    if (id === "atrim") await page.fill("#to", "0.5");
    if (id === "trim") await page.fill("#end", "0.75");
    if (await page.locator("textarea#text").count())
      await page.fill(
        "#text",
        { csv: "a,b\n1,2", json: '{"one":1}', jcsv: '[{"x":1}]' }[id] ||
          "Hello world",
      );
    if (id === "trim") {
      await page.waitForSelector(".reel canvas");
      console.log(await page.innerText("#sourceRate"));
      await page.click("#nextFrame");
      await page.waitForFunction(
        () => document.querySelector("video").currentTime > 0,
      );
    }
    await page.click("#run");
    if (["json", "qr"].includes(id)) {
      await page.waitForFunction(
        () =>
          document.querySelector("#status")?.textContent.startsWith("Done") &&
          document.querySelector("#out a"),
      );
    }
    if (id === "diff")
      await page.waitForFunction(() =>
        document.querySelector("#status").textContent.includes("Changes found"),
      );
    await page.waitForFunction(() => !document.querySelector("#run").disabled);
    if (id === "unzip") await page.getByText("Extract fixture.txt").click();
    const status = await page.innerText("#status");
    if (!status.startsWith("Done") && id !== "unzip")
      throw Error(id + ": " + status);
    const a = page.locator("#out a").first();
    await a.waitFor();
    const size = await a.evaluate(
      async (a) => (await (await fetch(a.href)).blob()).size,
    );
    assert(size > 0, id + " empty");
    if (id === "passport") {
      assert.equal(
        await page.locator("#out img").evaluate((el) => el.naturalWidth),
        413,
      );
      assert.equal(await page.locator("#out a").count(), 2);
    }
    if (["trim", "mute", "vcrop"].includes(id)) {
      const dims = await a.evaluate(
        (a) =>
          new Promise((resolve, reject) => {
            const v = document.createElement("video");
            v.onloadedmetadata = () =>
              resolve([v.videoWidth, v.videoHeight, v.duration]);
            v.onerror = () => reject(Error("Invalid video"));
            v.src = a.href;
          }),
      );
      console.log(id, dims);
      if (id === "vcrop") assert.equal(dims[0], dims[1]);
      if (id === "trim") assert(dims[2] > 0.45 && dims[2] < 1.1);
    }
    if (["merge", "album", "rotate", "split"].includes(id)) {
      const doc = await PDFDocument.load(
        Uint8Array.from(
          await a.evaluate(async (el) => [
            ...new Uint8Array(await (await fetch(el.href)).arrayBuffer()),
          ]),
        ),
      );
      assert.equal(doc.getPageCount(), ["merge", "album"].includes(id) ? 2 : 1);
    }
    console.log(id, size);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
