import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { tools } from "./src/kit/registry.js";
const base = process.env.KIT_URL || "http://localhost:5196/";
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: mobile ? 375 : 1440, height: 830 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const button = (name) => page.getByRole("button", { name, exact: true });
    const calls = [];
    await page.route(base + "fixture", async (route) => {
      calls.push(route.request().method());
      await route.fulfill({ json: { ok: true } });
    });
    for (const { key: k, id, name } of tools.filter(
      (t) => t.engine === "interactive",
    )) {
      try {
        await page.goto(base + "#" + id);
        await page.locator(".panel h1").waitFor();
        assert.equal(await page.locator(".panel h1").innerText(), name);
        if (k === 227) {
          await page.getByLabel("Request URL").fill(base + "fixture");
          assert.equal(calls.length, 0);
          for (const method of [
            "GET",
            "POST",
            "PUT",
            "PATCH",
            "DELETE",
            "HEAD",
          ]) {
            await page
              .getByLabel("Method", { exact: true })
              .selectOption(method);
            await button("Send request").click();
            await page
              .locator(".panel [role=status]")
              .filter({ hasText: "200" })
              .waitFor();
            assert.equal(calls.at(-1), method);
          }
        } else if (k === 201) {
          await page.getByText("Focus here and press a key").press("a");
          await page.getByText(/KeyA/).waitFor();
        } else if (k < 300) {
          await button("Run preview").click();
          await page.waitForFunction(
            () =>
              document.querySelector("iframe").srcdoc.includes("Hello") ||
              document.querySelector("iframe").srcdoc.includes("seagreen"),
          );
        } else if (k < 400) {
          await page.getByLabel("Sample text").fill("Fresh sample");
          await page.getByRole("heading", { name: "Fresh sample" }).waitFor();
        } else if (k < 500) {
          await button("Start").click();
          await button("Pause").click();
          await button("Reset").click();
        } else {
          await button(k === 533 ? "Open camera" : "Start recording").click();
          if (k === 533) {
            await page.waitForFunction(
              () => document.querySelector("video").videoWidth > 0,
            );
            await button("Take photo").click();
          } else {
            await button("Stop recording").waitFor();
            await page.waitForTimeout(k === 530 ? 4000 : 1800);
            await button("Stop recording").click();
          }
          const link = page.locator(".panel a[download]");
          await link.waitFor();
          assert.ok(
            await link.evaluate(
              async (a) => (await (await fetch(a.href)).blob()).size,
            ),
          );
        }
        console.log(mobile ? "phone" : "desktop", name);
      } catch (e) {
        errors.push([
          id,
          e.message.slice(0, 180),
          await page
            .locator(".panel")
            .innerText()
            .catch(() => ""),
        ]);
      }
    }
    console.log(JSON.stringify(errors));
    if (errors.length) process.exitCode = 1;
    await page.close();
  }
} finally {
  await browser.close();
}
