import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile, mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const dataset = JSON.parse(
  await readFile(new URL("../src/generated/dataset.json", import.meta.url)),
);
test("行程数据、照片和坐标完整", () => {
  assert.equal(dataset.places.length, 41);
  assert.equal(dataset.places.filter((p) => p.type === 4).length, 10);
  assert.equal(Object.keys(dataset.images).length, 127);
  assert.equal(new Set(dataset.places.map((p) => p.i)).size, 41);
  for (const place of dataset.places) {
    assert(place.coord.every(Number.isFinite));
    assert(place.p.every(Number.isFinite));
    for (const image of place.ps)
      assert(dataset.images[image]?.startsWith("data:image/"));
  }
  for (const route of dataset.routes) {
    assert.equal(route.stops.length, route.times.length);
    assert(route.line.length > 2);
    for (const id of route.stops)
      assert(dataset.places.some((p) => p.i === id));
  }
});

test("Vite 开发入口正常加载", async () => {
  const server = await createServer({ server: { host: "127.0.0.1", port: 0 } });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({
      channel: process.env.TEST_BROWSER_CHANNEL || "chrome",
    });
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(server.resolvedUrls.local[0]);
    await page.locator("nav button").first().waitFor();
    await page.locator("#listButton").click();
    assert.equal(await page.locator("#results .stop").count(), 41);
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    await server.close();
  }
});

for (const width of [1366, 390]) {
  test(`离线单文件交互：${width}px`, async () => {
    const browser = await chromium.launch({
      channel: process.env.TEST_BROWSER_CHANNEL || "chrome",
    });
    try {
      const page = await browser.newPage({
        viewport: { width, height: 840 },
        isMobile: width < 500,
        hasTouch: width < 500,
      });
      page.setDefaultTimeout(6000);
      const errors = [],
        requests = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("request", (request) => {
        if (/^https?:/.test(request.url())) requests.push(request.url());
      });
      await page.context().setOffline(true);
      await page.goto(new URL("../dist/index.html", import.meta.url).href);
      await page.locator('nav [data-route="0"]').waitFor({ state: "attached" });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          [...document.querySelectorAll("#scene img")].map((img) =>
            img.decode(),
          ),
        );
      });
      await page.evaluate(async (images) => {
        await Promise.all(
          Object.values(images).map((src) => {
            const img = new Image();
            img.src = src;
            return img.decode();
          }),
        );
      }, dataset.images);
      const click = (selector) =>
        page.locator(selector).first()[width < 500 ? "tap" : "click"]();
      assert((await page.locator(".pin").count()) > 0);
      for (const day of [0, 1, 2]) {
        await click(`nav [data-route="${day}"]`);
        const text = await page.locator("aside").textContent();
        assert(
          text.includes(dataset.routes[day].label),
          JSON.stringify({
            text: text.slice(0, 250),
            label: dataset.routes[day].label,
            errors,
          }),
        );
      }
      await click("#listButton");
      assert.equal(await page.locator("#results .stop").count(), 41);
      await page.locator("aside input").fill("民园广场");
      assert((await page.locator("#results .stop").count()) > 0);
      await click('#results [data-id="1"]');
      await click('aside [data-slide="0"]');
      assert(await page.locator("dialog").isVisible());
      await click('dialog [data-do="next"]');
      assert((await page.locator("#count").textContent()).startsWith("2 /"));
      await page.keyboard.press("Escape");
      assert(await page.locator("dialog").isHidden());
      await click('header [data-do="hotel"]');
      for (const tier of [0, 1]) {
        await click(`[data-tier="${tier}"]`);
        assert.equal(
          await page.locator(".roomrow:visible").count(),
          [6, 4][tier],
        );
      }
      await click('.roomrow[data-room="35"]');
      await click('[data-locate="35"]');
      await page.locator('.pin.sel[data-id="35"]').waitFor();
      await click("#guide");
      assert(await page.locator("#prep").isVisible());
      await page.keyboard.press("Escape");
      assert(await page.locator("#prep").isHidden());
      await click('.tools [data-do="measure"]');
      await click("#listButton");
      await click('#results [data-id="45"]');
      assert(
        (await page.locator("#measureStatus").textContent()).includes("天津站"),
      );
      await click('#results [data-id="36"]');
      await page.waitForFunction(() =>
        document
          .querySelector("#measureStatus")
          .textContent.includes("路网暂不可用"),
      );
      assert.equal(
        await page.locator("#measurePath").getAttribute("points"),
        null,
      );
      await page.context().setOffline(false);
      await page.route("https://routing.openstreetmap.de/**", (route) =>
        route.fulfill({
          json: {
            code: "Ok",
            routes: [
              {
                distance: 1800,
                duration: 1200,
                geometry: {
                  coordinates: [
                    [117.209, 39.135],
                    [117.205, 39.125],
                    [117.2, 39.117],
                  ],
                },
              },
            ],
          },
        }),
      );
      await click('#measureCard [data-measure-mode="car"]');
      await page.waitForFunction(() =>
        document.querySelector("#measureStatus").textContent.includes("驾车约"),
      );
      assert(
        (await page.locator("#measurePath").getAttribute("points")).split(" ")
          .length > 2,
      );
      await click('#measureCard [data-do="resetMeasure"]');
      assert.equal(
        await page.locator("#measurePath").getAttribute("points"),
        null,
      );
      await page.keyboard.press("Escape");
      assert(await page.locator("#measureCard").isHidden());
      assert.deepEqual(errors, []);
      // 测距是唯一主动联网功能，静态资源加载不应发送 HTTP 请求。
      assert(
        requests.every((url) =>
          url.startsWith("https://routing.openstreetmap.de/"),
        ),
      );
      await mkdir(new URL("../test-results/", import.meta.url), {
        recursive: true,
      });
      await page.screenshot({
        path: new URL(
          `../test-results/app-${width}.png`,
          import.meta.url,
        ).pathname.replace(/^\/(\w:)/, "$1"),
      });
    } finally {
      await browser.close();
    }
  });
}
