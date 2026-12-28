import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const base = process.env.KIT_URL || "http://localhost:5201/";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      viewport: { width: mobile ? 375 : 1366, height: 820 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    p.setDefaultTimeout(45000);
    p.on("pageerror", (e) => {
      console.log(e.message);
      process.exitCode = 1;
    });
    await p.route("**/*", (r) =>
      r.request().url().startsWith(base) ||
      !r.request().url().startsWith("http")
        ? r.continue()
        : r.abort(),
    );
    await p.goto(base + "#home");
    await p.waitForSelector("#files", { state: "attached" });
    await p.setInputFiles("#files", process.env.KIT_RECORDING);
    await p.locator("[data-open=trim]").first().click();
    await p.waitForSelector(".editor:not([hidden])").catch(async (e) => {
      console.log(await p.innerText("#status"));
      throw e;
    });
    const duration = await p
      .locator(".editor video")
      .evaluate((v) => v.duration);
    console.log("timeline", mobile, duration);
    assert.ok(Number.isFinite(duration) && duration > 1);
    await p.fill("#start", "0.1");
    await p.fill("#end", "0.85");
    await p.selectOption("#fps", "24");
    await p.click("#run");
    await p.waitForFunction(() => !document.querySelector("#run").disabled);
    console.log(await p.innerText("#status"));
    const length = await p
      .locator("#out a")
      .first()
      .evaluate(
        (a) =>
          new Promise((resolve, reject) => {
            const v = document.createElement("video");
            v.onloadedmetadata = () => resolve(v.duration);
            v.onerror = () => reject(Error("Decode failed"));
            v.src = a.href;
          }),
      );
    assert.ok(length > 0.5 && length < 1.2);
    console.log("export", length);
    await p.close();
  }
} finally {
  await browser.close();
}
