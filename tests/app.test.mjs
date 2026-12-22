import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile, mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const dataset = JSON.parse(
  await readFile(new URL("../src/generated/dataset.json", import.meta.url)),
);
test("行程数据、照片和坐标完整", () => {
  assert.equal(dataset.places.length, 47);
  assert.deepEqual(
    dataset.places.filter((p) => p.type === 5).map((p) => [p.i, p.name]),
    [[45, "天津站"]],
  );
  assert.deepEqual(
    dataset.places.filter((p) => p.type === 4).map((p) => p.i),
    [22, 36],
  );
  assert.deepEqual(
    dataset.places
      .filter((p) => p.breakfast)
      .map((p) => [p.i, p.type, p.breakfast.hotel]),
    [
      [37, 1, 36],
      [42, 1, 36],
    ],
  );
  const restaurants = dataset.places.filter((p) => p.type === 1);
  assert.equal(restaurants.length, 24);
  assert(
    restaurants.every((p) => p.guide[0] && p.menu?.length >= 2 && p.ps.length),
  );
  assert.equal(
    restaurants.filter((p) => p.credit?.includes("非门店实拍")).length,
    18,
  );
  assert.equal(Object.keys(dataset.images).length, 107);
  assert.equal(new Set(dataset.places.map((p) => p.i)).size, 47);
  const food = dataset.places.filter((p) => p.food);
  assert.deepEqual(
    food.map((p) => p.food.day),
    [0, 0, 1, 1, 2, 2, 2, 0, 0, 1, 1, 1, 1, 2, 2, 2],
  );
  for (const place of food) {
    assert.equal(place.type, 1);
    assert(
      place.food.sources.every(
        ([label, url]) => label && url.startsWith("https://"),
      ),
    );
    assert(!dataset.routes.some((route) => route.stops.includes(place.i)));
  }
  assert.match(
    dataset.places.find((p) => p.i === 28).title,
    /小白楼.*天津音乐厅/,
  );
  for (const [id, name] of [
    [48, "古文化街"],
    [49, "五大道公园"],
    [50, "润园"],
  ]) {
    const place = dataset.places.find((p) => p.i === id);
    assert.equal(place.name, name);
    assert.equal(place.type, 0);
    assert.equal(place.guide.length, 7);
    assert(!dataset.routes.some((route) => route.stops.includes(id)));
  }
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
    assert.equal(await page.locator("#results .stop").count(), 47);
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
      await click('.tools [data-do="all"]');
      assert.equal(await page.locator("#scene img").count(), 1);
      assert(await page.locator(".basemap").isVisible());
      await page.locator('.pin[data-id="45"]').waitFor();
      await page.waitForFunction(() => {
        const map = document.querySelector("#map").getBoundingClientRect();
        const base = document.querySelector(".basemap").getBoundingClientRect();
        return (
          base.left <= map.left + 1 &&
          base.top <= map.top + 1 &&
          base.right >= map.right - 1 &&
          base.bottom >= map.bottom - 1
        );
      });
      const corners = await page.locator(".basemap").evaluate((img) => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        return [0, img.naturalWidth - 1].flatMap((x) =>
          [0, img.naturalHeight - 1].map((y) => {
            ctx.clearRect(0, 0, 1, 1);
            ctx.drawImage(img, x, y, 1, 1, 0, 0, 1, 1);
            return ctx.getImageData(0, 0, 1, 1).data[3];
          }),
        );
      });
      assert.deepEqual(corners, [255, 255, 255, 255]);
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
      await click('aside [data-id="56"]');
      await page.locator('.pin.sel[data-id="56"]').waitFor();
      assert.match(await page.locator("aside").textContent(), /808 条点评/);
      await click('nav [data-route="1"]');
      await click('aside [data-id="60"]');
      await page.locator('.pin.sel[data-id="60"]').waitFor();
      assert.match(await page.locator("aside").textContent(), /赤峰道 58 号/);
      assert.match(
        await page.locator("aside .menu").textContent(),
        /海肠捞饭.*鲅鱼水饺/s,
      );
      await click('aside [data-slide="0"]');
      assert.match(
        await page.locator("#caption").textContent(),
        /海肠捞饭 · 菜品插画，非门店实拍/,
      );
      await page.keyboard.press("Escape");
      await click("#listButton");
      assert.equal(await page.locator("#results .stop").count(), 47);
      assert.equal(
        await page
          .locator("aside [data-cat]")
          .getByText("早餐", { exact: true })
          .count(),
        0,
      );
      await click('aside [data-cat="1"]');
      assert.equal(await page.locator("#results .stop").count(), 24);
      assert.equal(await page.locator('#results [data-id="37"]').count(), 1);
      await click('aside [data-cat="-1"]');
      await page.locator("aside input").fill("古文化街");
      await click('#results [data-id="48"]');
      await page.locator('.pin.sel[data-id="48"]').waitFor();
      assert.match(await page.locator("aside h2").textContent(), /津门故里/);
      await click("#listButton");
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
      assert.equal(await page.locator(".roomrow:visible").count(), 2);
      assert.match(await page.locator("#feature h3").textContent(), /白玉兰/);
      await click('.roomrow[data-room="22"]');
      await click('[data-locate="22"]');
      await page.locator('.pin.sel[data-id="22"]').waitFor();
      await click('header [data-do="hotel"]');
      await click('#rooms [data-do="breakfast"]');
      assert.equal(await page.locator("#results .stop").count(), 2);
      assert.match(
        await page.locator("#results").textContent(),
        /四平包子铺.*买又大餐厅/s,
      );
      await click('#results [data-id="42"]');
      assert.match(
        await page.locator("aside .menu").textContent(),
        /牛肉烧饼.*高汤云吞/s,
      );
      assert.match(
        await page.locator("aside").textContent(),
        /步行约 3–5 分钟/,
      );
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
