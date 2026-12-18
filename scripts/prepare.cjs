const f = require("fs"),
  {
    stays,
    places,
    lines,
    short,
    points,
    ids,
    names,
  } = require("../src/data/data.cjs"),
  P = require("pngjs").PNG,
  c = require("coordtransform"),
  assert = require("assert");
const path = require("node:path");
const asset = (n) => path.join(__dirname, "../src/assets", n);
f.mkdirSync(path.join(__dirname, "../src/generated"), { recursive: true });
let base = new P({ width: 2816, height: 2560 });
for (let n of Object.keys({
  ...require("../src/assets/big.json"),
  ...require("../src/assets/east.json"),
})) {
  let [x, y] = n.split("_").map(parseFloat);
  P.bitblt(
    P.sync.read(f.readFileSync(asset(n))),
    base,
    0,
    0,
    256,
    256,
    (x - 54101) * 256,
    (y - 25013) * 256,
  );
}
const proj = require("../src/projection.js").default;
const { extra, sight, links } = require("../src/data/photos.cjs");
let list = [],
  images = {};
const omittedHotels = new Set([18, 32, 33, 34]);
function add(
  i,
  name,
  type,
  title,
  tag,
  addr,
  pics,
  credit,
  url,
  good,
  bad,
  coord,
) {
  if (coord) points[i] = coord;
  let ps = pics ? pics.split(" ") : [];
  const original = ps.length;
  if (extra[i]) ps = [...new Set(ps.concat(extra[i][0].split(" ")))];
  const ref = url.match(/tianjin-154-(\d+)/)?.[1];
  if (ref) credit += " · Trip.com " + ref;
  if (sight[i])
    url = "https://you.ctrip.com/sight/tianjin154/" + sight[i] + ".html";
  else if (links[i]) url = links[i];
  else if (ref)
    url =
      "https://uri.amap.com/search?keyword=" +
      encodeURIComponent("天津" + name) +
      "&city=天津";
  assert(!url.includes("trip.com/") || url.includes("ctrip.com/"));
  for (let n of ps) {
    let b = f.readFileSync(asset(n + ".jpg"));
    images[n] =
      "data:image/" +
      (b[0] === 82 ? "webp" : "jpeg") +
      ";base64," +
      b.toString("base64");
  }
  list[i] = {
    i,
    name,
    type,
    title,
    tag,
    addr,
    ps,
    credit,
    original,
    more: extra[i]?.[1],
    url,
    good,
    bad,
    p: proj(points[i]),
    coord: points[i],
  };
}
places
  .find((x) => x[0] === 1)
  .splice(
    4,
    3,
    "newmp0",
    "五大道约会游记 · 民园拱廊与周边俯视图",
    "https://hk.trip.com/moments/detail/tianjin-154-142575854/",
  );
places.find((x) => x[0] === 8)[4] = "x21 x20 x22";
for (let [i, n, t, a, p, d, u, g, b] of places)
  add(
    i,
    [
      "棠礼 / 迪迪",
      "民园广场",
      "山枫",
      "松野橘",
      "翰菩",
      "树懒",
      "豆猫",
      "安里甘",
      "12Stay",
      ,
      ,
      ,
      "恒隆",
      "意风区",
    ][i],
    [2, 3, 1, 2, 2, 2, 2, 0, 0, 0, 0, 0, 3, 3][i],
    n,
    t,
    a,
    p,
    d.replace("非店方房间保证", "多地点合辑"),
    u,
    g,
    b,
  );
const bd = require("../src/assets/sleep.json"),
  walking = require("../src/assets/walk.json"),
  sequence = [2, 1, 3, 0, 4, 5];
stays.forEach(([n, t, a, p, d, g, b, u], k) => {
  if (omittedHotels.has(17 + k)) return;
  const j = sequence[k];
  add(
    17 + k,
    ["大同道亚朵", "桔子水晶", "小白楼亚朵", "朗丽兹", "滨江道亚朵S", "欢朋"][
      k
    ],
    4,
    n,
    t,
    a,
    p,
    "携程房型图 · " + d,
    u,
    g,
    b,
    c.bd09togcj02(...bd[j]),
  );
  list[17 + k].roomType = d;
  list[17 + k].walk = walking.durations[j].map((t) => Math.round(t / 60));
});
for (let [i, p, id, a, g, b] of [
  [
    9,
    "locpic90 locpic91",
    159731412,
    "西宁道 · 西开总堂",
    "用竖构图保留圆顶，走到公共街面再拍双人照。",
    "圣诞礼仪优先。内景只作建筑参考，不把入内或拍摄当作必选。",
  ],
  [
    10,
    "locpic100 locpic101",
    148946884,
    "滨江道步行街中段",
    "找一扇暖色橱窗拍合影，再到辽宁路吃点东西。",
    "街长且人多，只走顺路的一段。图片为滨江道街景游记，不是固定机位。",
  ],
  [
    11,
    "locpic110 locpic111",
    159003433,
    "赤峰道 72 号",
    "最有辨识度的是大门的曲线和碎瓷纹样。纯色外套比格纹更好拍。",
    "室内要另购票。只为拍照，看外墙 20 分钟足够。",
  ],
  [
    14,
    "locpic141 locpic140",
    153158237,
    "天津站南广场附近",
    "把镂空钟盘放在蓝天前，让人站在画面下方。",
    "广场风大，拍完就过桥。若从天津站离开，这里是提前收工点。",
  ],
  [
    15,
    "alt00 alt01",
    148856765,
    "世纪钟与津湾之间",
    "白天看桥梁结构，入夜到河岸拍桥和倒影。",
    "桥面不适合长时间架机，按现场指引穿行。",
  ],
  [
    16,
    "alt10 alt12",
    143502878,
    "解放北路 · 海河岸边",
    "把河面留在下半幅，从岸边回望天津站和世纪钟，作为旅程最后一张照片。",
    "夜景组图包括隔河视角，午后返程不用等灯。",
  ],
])
  add(
    i,
    names[i],
    i === 10 ? 3 : 0,
    names[i],
    short[i],
    a,
    p,
    "Trip.com · 地点游记，非圣诞布景预告",
    "https://www.trip.com/moments/detail/tianjin-154-" + id + "/",
    g,
    b,
  );
for (let [i, n, a, p, id, g, b, x, y] of [
  [
    23,
    "起士林",
    "浙江路 33 号",
    "locpic230 locpic231",
    62206080,
    "平安夜从泰安道转去小白楼，想坐下来吃传统西餐选这里。",
    "先问是否有普通菜单、要不要订位。不要为了赶预约牺牲街角蓝调。",
    117.2155363,
    39.1158395,
  ],
  [
    24,
    "锅大婶",
    "恒隆广场 4 层西庭",
    "locpic240 locpic241",
    148880902,
    "留在商场暖身，点一份八珍豆腐和一道清爽蔬菜。",
    "节日先看排号。若想看活动，错开晚高峰再吃。",
    117.1980136,
    39.1283077,
  ],
  [
    25,
    "Venezia",
    "意风区自由道 48 号",
    "locpic250 locpic251",
    202023,
    "威尼斯意餐酒吧，周六午饭可以分一份披萨和意面。",
    "赶车就先问上菜时间，别把取箱余量拿来排队。",
    117.1976022,
    39.1349269,
  ],
])
  add(
    i,
    n,
    1,
    n,
    "正餐备选",
    a,
    p,
    "携程餐厅图集 · 菜品示例",
    "https://you.ctrip.com/food/tianjin154/" + id + ".html",
    g,
    b,
    [x, y],
  );
add(
  26,
  "香溢",
  1,
  "香溢 Zest · 丽思卡尔顿",
  "正式约会",
  "大沽北路 167 号 · 酒店定位",
  "",
  "携程酒店西餐厅",
  "https://www.ritzcarlton.com/zh-cn/hotels/tsnrz-the-ritz-carlton-tianjin/dining/",
  "适合想好好坐下来过平安夜的两个人，离泰安道近。",
  "没核实节日餐价和座位，问清服务费与取消条件再订。",
  [117.214586, 39.121455],
);
add(
  27,
  "辽宁路",
  1,
  "辽宁路小吃街",
  "午餐备选",
  "滨江道交口附近 · 以街口店铺定位",
  "",
  "高德 · 街口参考",
  "https://www.amap.com/place/B0FFJHGKEM",
  "周五两人分着吃，留点胃口给晚餐。想坐下吃天津菜，可另搜辽宁路 140 号三合益餐厅，先确认营业。",
  "想暖和休息就改去室内面馆，别在风口排队。",
  [117.20095, 39.125864],
);
add(
  28,
  "音乐厅",
  0,
  "天津音乐厅",
  "新增 · 顺路看外观",
  "小白楼 · 与起士林同片区",
  "",
  "高德查位置",
  "https://uri.amap.com/search?keyword=天津音乐厅&city=天津",
  "如果晚餐选起士林，可以提前十分钟来看广场和柱廊，拍一张有尺度感的广角合照。",
  "只推荐路过拍建筑，不安排入场；晚餐不在这里就不用专程跑。",
  [117.21503, 39.115538],
);
const portraits = require("../src/data/portraits.cjs"),
  fields = require("../src/data/field.cjs");
assert.equal(portraits.length, list.length);
assert.equal(fields.length, list.length);
list.forEach((o, i) => {
  assert(fields[i].length === 7 && fields[i].every(Boolean));
  assert(portraits[i].length > 75);
  o.guide = [portraits[i], ...fields[i].slice(1)];
});
const baths = require("../src/data/bath.cjs");
baths.push([
  72318543,
  "白玉兰",
  "白玉兰酒店（天津五大道民园广场景区店）",
  "和平区贵州路 46 号 · 022-27815000",
  [117.20029, 39.117515],
  [17, 31, 13, 34, 32],
  14,
  "豪华大床房 · 约 20–30㎡",
  "未确认浴缸",
  null,
  "magnew0 magnew2 magnew1 magnew3",
  "12 月 24 日 · 暂定",
  "位于五大道西侧，靠近贵州路。早上去民园广场或西开教堂都能步行，适合想节省住宿费、把预算留给平安夜晚餐的旅客。店名带民园广场，但酒店并不在广场门口。",
  "有住客肯定房间供暖和热水。若只在晚上回酒店休息，可以作为价格参照。",
  "豪华大床房面积跨度较大，个别住客反映空间紧凑。订前确认能否安排接近 30㎡ 的外窗房。平安夜拍完泰安道后建议打车。",
  "未核实室内节日布置，主要考虑地段与价格。",
  "白天在窗侧借自然光拍半身，避开门口通道。",
]);
baths.forEach(
  (
    [
      id,
      name,
      title,
      addr,
      bd,
      walk,
      start,
      roomType,
      bath,
      price,
      pics,
      tag,
      intro,
      good,
      bad,
      festive,
      photo,
    ],
    k,
  ) => {
    const i = 29 + k;
    if (omittedHotels.has(i)) return;
    add(
      i,
      name,
      4,
      title,
      tag,
      addr,
      pics,
      "携程房型图 · " + roomType,
      "https://hotels.ctrip.com/hotels/" + id + ".html",
      good,
      bad,
      c.bd09togcj02(...bd),
    );
    Object.assign(list[i], {
      walk,
      roomType,
      bath,
      price,
      guide: [
        intro,
        photo,
        festive,
        k === 1 ? "日落后至夜间" : "次日 08:30–09:30，窗边自然光",
        "按指定房型付费",
        "先确认浴缸及房型、取消条款和行李寄存",
        start + ":00 后入住，12:00 前退房",
      ],
    });
  },
);
const tubs = require("../src/data/tubs.cjs");
for (const o of list.filter((o) => o.type === 4)) {
  const [state, style, detail, photos = {}] = tubs[o.i];
  o.tub = {
    state,
    style,
    detail,
    links: Object.entries(photos).map(([label, key]) => {
      assert(o.ps.includes(key));
      return [label, o.ps.indexOf(key)];
    }),
  };
}
const breakfasts = require("../src/data/breakfast.cjs");
for (const {
  i,
  hotel,
  name,
  title,
  addr,
  coord,
  intro,
  ...details
} of breakfasts) {
  assert(!list[i] && list[hotel]?.type === 4 && coord.every(Number.isFinite));
  list[i] = {
    i,
    name,
    type: 5,
    title,
    addr,
    coord,
    p: proj(coord),
    ps: [],
    tag: "从" + list[hotel].name + "出发",
    guide: [intro],
    breakfast: { hotel, ...details },
  };
}
const stations = [
  [
    "天津站",
    "河北区新纬路 1 号 · 南进站口",
    [117.209262, 39.135387],
    "B0FFFYK0YM",
    "从世纪钟一侧去乘车，可先找南进站口。点位定在站口，不是世纪钟。",
  ],
  [
    "天津西站",
    "红桥区西站前街 1 号 · 南广场",
    [117.163439, 39.15621],
    "B001616X03",
    "点位定在南广场。到站后看铁路指示进站，不把测距当作检票预留时间。",
  ],
  [
    "天津南站",
    "西青区张家窝镇 · 柳静路",
    [117.0548028, 39.0560194],
    "B0016113IJ",
    "点位为站房参考，不代表开放入口。按 12306 与现场提示核对进站口，市区出发优先考虑地铁或打车。",
  ],
];
for (const [k, [name, addr, point, poi, intro]] of stations.entries()) {
  const i = 45 + k,
    coord = k === 2 ? c.wgs84togcj02(...point) : point;
  list[i] = {
    i,
    name,
    type: 6,
    title: name,
    addr,
    coord,
    p: proj(coord),
    ps: [],
    tag: "铁路出行",
    guide: [intro],
    url: "https://www.amap.com/place/" + poi,
  };
}
const routes = [[1, 2, 3, 4, 7, 8], ids[1], ids[2]].map((stops, i) => {
  let [label, times, start, end] = lines[i],
    r = require(
      i ? "../src/assets/route" + i + ".json" : "../src/assets/dec24.json",
    ).routes[0];
  assert.equal(times.split(" ").length, stops.length);
  let line = r.geometry.coordinates.map((x) => proj(c.wgs84togcj02(...x)));
  assert.equal(stops.length, r.legs.length + 1);
  return {
    label,
    times: times.split(" "),
    start,
    end,
    stops,
    line,
    km: (r.distance / 1000).toFixed(2),
    legs: r.legs.map((l) => Math.round(l.distance / 10) * 10),
  };
});
const placesById = list.filter(Boolean);
assert.equal(
  placesById.length,
  29 + baths.length - omittedHotels.size + breakfasts.length + stations.length,
);
const data = { places: placesById, routes, images };
f.writeFileSync(
  path.join(__dirname, "../src/generated/dataset.json"),
  JSON.stringify(data),
);
f.writeFileSync(
  path.join(__dirname, "../src/generated/basemap.png"),
  P.sync.write(base),
);
console.log(
  placesById.length + " places, " + Object.keys(images).length + " photos",
);
