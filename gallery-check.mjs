import { chromium } from "playwright-core";
import tools from "./src/images.json" with { type: "json" };
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const base = process.env.KIT_URL || "http://localhost:5199/";
try {
  for (const width of [1366, 375]) {
    const p = await browser.newPage({
      viewport: { width, height: 850 },
      isMobile: width < 600,
      hasTouch: width < 600,
    });
    p.on("pageerror", (e) => {
      console.log("PAGE", e.message);
      process.exitCode = 1;
    });
    p.setDefaultTimeout(7000);
    await p.goto(base);
    await p.waitForSelector(".cards");
    if (process.env.KIT_SHOTS)
      await p.screenshot({
        path: process.env.KIT_SHOTS + "/gallery" + width + ".png",
      });
    const file = {
      name: "fixture.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        await p.evaluate(() => {
          const c = document.createElement("canvas");
          c.width = 320;
          c.height = 240;
          const g = c.getContext("2d");
          g.fillStyle = "#39aa99";
          g.fillRect(0, 0, 320, 240);
          g.fillStyle = "#fff";
          g.fillRect(10, 10, 50, 50);
          return c.toDataURL().split(",")[1];
        }),
        "base64",
      ),
    };
    let count = 0;
    for (const tool of tools) {
      if (tool.key === 62 && !process.env.KIT_HEIC) {
        console.log("Skip HEIC without KIT_HEIC fixture");
        continue;
      }
      try {
        await p.goto(base + "#" + tool.id);
        await p.waitForFunction(
          (name) => document.querySelector("h1")?.textContent === name,
          [6, 48].includes(tool.key) ? "Crop, Rotate & Flip" : tool.name,
        );
        if (![74, 86].includes(tool.key))
          await p.setInputFiles(
            "#files",
            tool.key === 62
              ? process.env.KIT_HEIC
              : tool.multi
                ? [file, file]
                : file,
          );
        if ([0, 1, 2, 3, 21, 46, 88].includes(tool.key))
          await p.waitForFunction(() =>
            document.querySelector(".image-meta")?.textContent.includes("320"),
          );
        if (tool.key === 89) {
          const size = p.getByLabel("Photo size", { exact: true });
          await size.selectOption({ label: "Job application · 200 × 230 px" });
          await p.waitForSelector('.image-meta:has-text("200 × 230")');
          await size.selectOption("0");
          await p.getByRole("button", { name: "10 × 15 cm sheet" }).click();
        }
        if ([5, 6, 48].includes(tool.key)) {
          await p.getByRole("button", { name: "↷ Right" }).click();
          await p.waitForSelector('.image-meta:has-text("240 × 320")');
          await p.getByRole("button", { name: "Flip horizontal" }).click();
          await p.getByRole("button", { name: "1:1", exact: true }).click();
          await p.waitForSelector('.image-meta:has-text("240 × 240")');
        }
        await p.click("#run");
        await p.waitForFunction(() => !document.querySelector("#run").disabled);
        const result = await p.evaluate(async () => {
          const links = [...document.querySelectorAll("#out a")];
          for (const a of links) {
            const b = await (await fetch(a.href)).blob();
            if (!b.size) return "empty";
            if (b.type.startsWith("image/") && b.type !== "image/x-icon") {
              const im = new Image();
              im.src = a.href;
              await im.decode();
              if (!im.width) return "bad image";
            }
          }
          if (!links.length)
            return document.querySelector("#status").textContent || "no output";
          if (document.documentElement.scrollWidth > innerWidth + 1)
            return "overflow";
          return "ok";
        });
        assert.equal(result, "ok");
        if ([5, 6, 48].includes(tool.key))
          assert.equal(await p.locator("#out a").count(), 2);
        if (tool.key === 89)
          await p.waitForFunction(
            () => document.querySelector("#out img")?.naturalWidth === 1181,
          );
        if (tool.key === 88) {
          const download = p.waitForEvent("download");
          await p.getByText("Save all as ZIP").click();
          const archive = await download;
          const { default: Zip } = await import("jszip");
          const { readFile } = await import("node:fs/promises");
          assert.equal(
            Object.keys(
              (await Zip.loadAsync(await readFile(await archive.path()))).files,
            ).length,
            2,
          );
        }
        count++;
      } catch (e) {
        console.log("FAIL", width, tool.id, e.message.slice(0, 120));
        process.exitCode = 1;
      }
    }
    console.log(width, count, "passed");
    await p.close();
  }
} finally {
  await browser.close();
}
