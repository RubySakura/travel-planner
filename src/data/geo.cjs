const fs = require("fs"),
  assert = require("assert");
const img = (n) =>
  "data:image/" +
  (n.endsWith("png") ? "png" : "jpeg") +
  ";base64," +
  fs.readFileSync(n).toString("base64");
const m = (i) => require("../assets/m" + i + ".json");
let names = [
  "棠礼的花园・迪迪",
  "民园广场",
  "山枫附近",
  "松野橘",
  "翰菩",
  "树懒南法花园",
  "豆猫咖啡",
  "安里甘",
  "12Stay",
  "西开教堂",
  "滨江道",
  "瓷房子",
  "恒隆广场",
  "意风区",
  "世纪钟",
  "解放桥",
  "津湾广场",
];
let ids = [
  [1, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [0, 1, 2, 3, 7, 8],
  [6, 5, 4, 7, 8],
  [0, 1, 2, 3, 4, 5, 6],
];
let shades = ["#ae3030", "#176b64", "#284d87", "#ae3030", "#ae3030", "#ae3030"];
let pt = ([x, y]) => [
  Math.round((((x + 180) / 360) * 32768 - 27050) * 256),
  Math.round(
    ((1 - Math.asinh(Math.tan((y * Math.PI) / 180)) / Math.PI) * 16384 -
      12507) *
      256,
  ),
];
let points = m(5).d.concat(m(0).d.slice(1), m(1).d, m(2).d),
  sides = [1, -1, -1, -1, 1, 1, 1, -1, 1, -1, -1, 1, -1, -1, 1, -1, 1];
function draw(i) {
  let { w, h, pts } = m(i),
    wide = i === 6;
  let svg = `<svg viewBox="${wide ? "120 30 900 972" : `0 0 ${w} ${h}`}" aria-label="${wide ? "全城候选点总图" : "五大道备选步行图"}"><image width="${w}" height="${h}" href="${img("map" + i + ".png")}"/>`;
  for (let n of wide ? [1, 2, 3, 4, 5] : [i]) {
    let a = m(n),
      [x, y] = pt(a.d[0]),
      line = wide
        ? a.line.map(([u, v]) => [
            x + (u - a.pts[0][0]) / 2,
            y + (v - a.pts[0][1]) / 2,
          ])
        : a.line;
    svg += ["white", shades[n]]
      .map(
        (c, k) =>
          `<polyline points="${line.join(" ")}" fill="none" stroke="${c}" stroke-width="${k ? 5 : 8}" stroke-linecap="round" stroke-linejoin="round"/>`,
      )
      .join("");
  }
  let list = wide ? names.map((_, i) => i) : ids[i];
  list.forEach((id, k) => {
    let [x, y] = wide ? pt(points[id]) : pts[k],
      side = wide ? sides[id] : x > w / 2 ? -1 : 1,
      label = (wide ? "" : k + 1 + " ") + names[id],
      size = wide ? 22 : 19,
      width = Math.ceil(label.replace(/[a-z0-9 ]/gi, "x").length * size + 18),
      color = id < 9 ? shades[0] : id < 13 ? shades[1] : shades[2];
    let offset = wide && id === 1 ? 10 : 0;
    svg += `<g transform="translate(${x} ${y})"><circle r="8" stroke="white" stroke-width="3" fill="${color}"/><rect x="${side === 1 ? 10 : -width - 10}" y="${offset - 16}" width="${width}" height="32" fill="${color}" rx="6"/><text x="${side === 1 ? 19 : -width - 1}" y="${offset + 8}" font-size="${size}" fill="white" font-weight="bold">${label}</text></g>`;
  });
  return svg + "</svg>";
}

module.exports = { draw, points, names, ids };
