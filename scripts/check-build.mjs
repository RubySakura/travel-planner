import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
const dir = new URL("../dist/", import.meta.url);
assert.deepEqual(await readdir(dir), ["index.html"], "构建必须只有一个 HTML");
const html = await readFile(new URL("index.html", dir), "utf8");
assert(!/<script[^>]+src\s*=/i.test(html), "不能有外部脚本");
assert(
  !/<link[^>]+(?:stylesheet|modulepreload)/i.test(html),
  "不能有外部样式或模块",
);
assert(
  !/\b(?:OVERVIEWMAP|BASEMAP|DATASET|PROJECTCODE|TOURSTYLE|TABCODE|TOURCODE|MEASURECODE)\b/.test(
    html,
  ),
  "不能留下模板占位符",
);
assert(
  /<meta\s+charset=["']?utf-8/i.test(html.slice(0, 1024)),
  "UTF-8 声明必须位于前 1024 字节",
);
assert(html.includes("data:image/png;base64,"));
assert(
  html.includes("data:font/woff2;base64,") ||
    html.includes("data:application/font-woff2;base64,"),
);
console.log(
  "单 HTML 检查通过：" +
    (Buffer.byteLength(html) / 1024 / 1024).toFixed(2) +
    " MiB",
);
