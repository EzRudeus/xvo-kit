import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const base = process.env.KIT_URL || "http://localhost:5201/";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      viewport: { width: mobile ? 375 : 1366, height: 840 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    p.setDefaultTimeout(20000);
    p.on("pageerror", (e) => {
      console.log("page error", e.message);
      process.exitCode = 1;
    });
    await p.goto(base);
    const sample = await p.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 800;
      c.height = 500;
      const g = c.getContext("2d");
      g.fillStyle = "#206855";
      g.fillRect(0, 0, 800, 500);
      g.fillStyle = "white";
      g.font = "50px sans-serif";
      g.fillText("XVO", 80, 120);
      return c.toDataURL();
    });
    const file = {
      name: "example.png",
      mimeType: "image/png",
      buffer: Buffer.from(sample.split(",")[1], "base64"),
    };
    for (const id of [
      "photo-editor",
      "image-converter",
      "image-compressor",
      "screenshot-studio",
      "image-compare",
      "image-viewer",
    ]) {
      console.log("start", mobile, id);
      await p.goto(base + "#" + id);
      await p.waitForSelector("#files", { state: "attached" });
      await p.setInputFiles(
        "#files",
        ["image-converter", "image-compare"].includes(id) ? [file, file] : file,
      );
      await p.waitForSelector(".stage canvas");
      await p.waitForFunction(() =>
        document.querySelector(".image-meta")?.textContent.includes("800"),
      );
      const opt = async (key, v) => {
        const field = p.locator('[data-setting="' + key + '"]');
        if (await field.isVisible()) return field.selectOption(v);
        return p
          .locator(".segments:visible")
          .getByRole("button", { name: v, exact: true })
          .click();
      };
      if (id === "photo-editor") {
        await opt("crop", "1:1");
        await p
          .getByRole("button", { name: "Annotations", exact: true })
          .click();
        await opt("mode", "Box");
        const canvas = p.locator(".stage canvas");
        await canvas.scrollIntoViewIfNeeded();
        const r = await canvas.boundingBox();
        await p.mouse.move(r.x + 30, r.y + 30);
        await p.mouse.down();
        await p.mouse.move(r.x + 80, r.y + 70);
        await p.mouse.up();
        await p.waitForSelector(".image-meta:has-text('1 marks')");
      }
      if (id === "image-converter") {
        await opt("format", "AVIF");
        await opt("limit", "256");
        await p.fill('[data-setting="suffix"]', "-small");
      }
      if (id === "image-compressor") {
        await opt("format", "JPEG");
        await p.waitForSelector(".stage img:not([hidden])");
        const range = p.locator(".swipe");
        await range.scrollIntoViewIfNeeded();
        const box = await range.boundingBox();
        await p.mouse.click(box.x + box.width * 0.75, box.y + box.height * 0.5);
        assert.ok(+(await range.inputValue()) > 65);
        assert.match(
          await p.locator(".stage img").evaluate((el) => el.style.clipPath),
          /inset/,
        );
      }
      if (id === "screenshot-studio") {
        await p.getByRole("button", { name: "Frame", exact: true }).click();
        await opt("frame", "Windows");
        await opt("aspect", "1:1");
      }
      if (id === "image-compare") await opt("view", "Difference");
      await p.click("#imageStudio .primary");
      await p.waitForFunction(() => !document.querySelector("#run").disabled);
      const status = await p.innerText("#status");
      assert.ok(await p.locator("#out a").count(), status);
      const results = await p.locator("#out a").evaluateAll((nodes) =>
        Promise.all(
          nodes.map(async (a) => {
            const data = await (await fetch(a.href)).blob(),
              img = await createImageBitmap(data);
            return [img.width, img.height, data.type, a.download];
          }),
        ),
      );
      console.log(results);
      if (id === "photo-editor") assert.equal(results[0][0], 500);
      if (id === "image-converter") {
        assert.equal(results.length, 2);
        assert.deepEqual(results[0], [
          256,
          160,
          "image/avif",
          "example-small.avif",
        ]);
      }
      if (id === "image-compressor") assert.equal(results[0][2], "image/jpeg");
      if (id === "screenshot-studio")
        assert.equal(results[0][0], results[0][1]);
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        id + " overflow",
      );
    }
    await p.close();
  }
} finally {
  await browser.close();
}
