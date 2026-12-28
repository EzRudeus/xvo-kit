import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { tools, categories } from "./src/kit/registry.js";
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
const base = process.env.KIT_URL || "http://localhost:5196/";
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(20000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (
      r.method() !== "GET" ||
      (/^https?:/.test(r.url()) && !r.url().startsWith(base))
    )
      errors.push([r.method(), r.url().slice(0, 90)]);
  });
  const goto = async (id) => {
    await p.goto(base + "#" + id);
    await p.waitForFunction(
      (id) =>
        location.hash.slice(1) === id &&
        document.title.startsWith(
          id === "home"
            ? "Home"
            : id === "settings"
              ? "Settings"
              : id === "privacy"
                ? "Privacy"
                : "",
        ),
      id,
    );
    await p.waitForTimeout(120);
  };
  const tool = async (id) => {
    await goto(id);
    await p
      .locator("h1")
      .filter({ hasText: tools.find((t) => t.id === id).name })
      .first()
      .waitFor();
  };
  await goto("home");
  await p.locator(".faq").waitFor();
  await p.keyboard.press("Control+k");
  await p.fill("#query", "Diff Checker");
  await p.keyboard.press("Enter");
  await p.locator("#other").waitFor();
  await p.getByText("Load sample").click();
  await p.waitForSelector('#status:has-text("Changes found")');
  await p.click(".trail .star");
  await goto("favorites");
  await p.locator('.card a[href="#diff"]').waitFor();
  await goto("settings");
  await p.getByRole("button", { name: "dark", exact: true }).click();
  await p.waitForSelector('html[data-theme="dark"]');
  await goto("privacy");
  for (const group of categories) {
    await goto("category/" + group.toLowerCase());
    await p
      .getByRole("heading", { name: group + " tools", exact: true })
      .waitFor();
    assert.equal(
      await p.locator(".card").count(),
      tools.filter((x) => x.group === group).length,
    );
  }
  console.log(
    "navigation, settings, favorites, search, diff and 12 categories OK",
  );
  await tool("uuid");
  await p.selectOption("select", "v7");
  await p.waitForFunction(
    () => document.querySelector("pre")?.innerText[14] === "7",
  );
  await tool("qr");
  await p.fill("#text", "XVO round trip");
  await p.waitForTimeout(600);
  const png = await p
    .locator("#out a")
    .first()
    .evaluate(async (el) => [
      ...new Uint8Array(await (await fetch(el.href)).arrayBuffer()),
    ]);
  await tool("qr-code-scanner");
  await p.setInputFiles("#files", {
    name: "test.png",
    mimeType: "image/png",
    buffer: Buffer.from(png),
  });
  await p.click("#run");
  await p.waitForSelector('pre:has-text("XVO round trip")');
  await tool("json-formatter");
  await p.getByText("Sample", { exact: true }).click();
  await p.getByText("Table", { exact: true }).click();
  await p.waitForSelector('td:has-text("Rudy")');
  await tool("text-redactor");
  await p.fill("#arg0", "Email me at test@example.test for more");
  await p.waitForSelector("mark");
  assert(
    !(
      await p
        .locator("#out a")
        .evaluate(async (x) => (await fetch(x.href)).text())
    ).includes("test@example.test"),
  );
  await tool("prime-number-checker");
  await p.fill("#arg0", "97");
  await p.click("#run");
  await p.waitForSelector('pre:has-text("Prime")');
  console.log("UUID v7, QR round trip, JSON table, redaction and Rust OK");
  for (const width of [320, 390, 768, 1366]) {
    await p.setViewportSize({ width, height: 850 });
    for (const id of [
      "home",
      "settings",
      "category/media",
      "diff",
      "qr",
      "uuid",
      "json-formatter",
      "text-redactor",
      "audio-inspector",
      "trim",
    ]) {
      await goto(id);
      await p.evaluate(() => document.fonts.ready);
      const extra = await p.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      if (extra > 1) errors.push([width, id, extra]);
    }
  }
  console.log("layout checks", errors);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
