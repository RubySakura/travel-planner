import "./styles.css";
import dataset from "./generated/dataset.json";
import projection from "./projection.js";
import coordtransform from "coordtransform";

// 地图、侧栏与住宿视图共享状态，保留同一模块避免改变交互时序。
const { places, routes, images } = dataset,
  list = [];
for (const o of places) list[o.i] = o;
const project = projection;
const $ = (s) => document.querySelector(s),
  map = $("#map"),
  panel = $("aside"),
  modal = $("dialog"),
  mobile = () => innerWidth <= 880,
  order = [0, 1, 2],
  types = ["拍照", "餐厅", "咖啡", "街区", "住宿", "早餐", "火车站"],
  colors = [
    "#346280",
    "#a35b25",
    "#865477",
    "#2c7163",
    "#4e4c86",
    "#99511a",
    "#315d72",
  ],
  icons = [
    "M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
    "M4 3v6q3 4 6 0V3M7 3v18M18 21V3q-5 4-4 11h4",
    "M3 7h14v7q0 4-7 4t-7-4zM17 8h2a3 3 0 0 1 0 6h-2M3 21h15M7 2v2m5-2v2",
    "M2 21h20M4 20V9l8-6 8 6v11M9 20v-7h6v7M12 7v2",
    "M3 20V5M3 16h18v4M3 10h5v6M9 16v-6h9q3 0 3 3v3",
    "M3 19h18M5 15h14M8 15a4 4 0 0 1 8 0M12 4v3M5 7l2 2M19 7l-2 2",
    "M6 17V6q0-3 6-3t6 3v11H6z M6 10h12 M9 14h.1 M15 14h.1 M9 17l-3 4 M15 17l3 4",
  ];
const icon = (i) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="--ink:${colors[i]}" aria-hidden="true"><path d="${icons[i]}"/></svg>`;
let route = 0,
  selected = -1,
  mode = "route",
  zoom = 1,
  cx = 1000,
  cy = 1400,
  slide = 0,
  category = -1,
  frame = 0;
const r = () =>
    route >= 0
      ? routes[route]
      : {
          stops: chosen.flatMap((n) => routes[n].stops),
          line: chosen.flatMap((n) => routes[n].line),
        },
  hit = (i) => r().stops.indexOf(i),
  chip = (i, t) =>
    `<button class=pill data-id=${i}>${t || list[i].name}</button>`,
  act = (id, t) => `<button class=pill data-do=${id}>${t}</button>`,
  routeBtn = (i) =>
    `<button data-route=${i} class="pill ${route === i ? "on" : ""}">${routes[i].label}</button>`;
const filters = new Set(),
  legend = $(".legend");
legend.innerHTML =
  '<b></b><div role="group" aria-label="筛选地图图钉，可多选"><button data-type="-1">全部</button>' +
  types
    .map(
      (n, i) =>
        `<button data-type="${i}" style="--ink:${colors[i]}">${icon(i)}${n}</button>`,
    )
    .join("") +
  "</div>";
function syncFilters() {
  legend
    .querySelectorAll("button")
    .forEach((b) =>
      b.setAttribute(
        "aria-pressed",
        +b.dataset.type === -1 ? !filters.size : filters.has(+b.dataset.type),
      ),
    );
}
function filterType(t) {
  if (t < 0) filters.clear();
  else if (filters.has(t)) filters.delete(t);
  else filters.add(t);
  if (filters.size === types.length) filters.clear();
  syncFilters();
  if (selected >= 0 && filters.size && !filters.has(list[selected].type))
    overview();
  if ((t === 5 || t === 6) && filters.size === 1 && filters.has(t)) fit(true);
  else paint();
}
syncFilters();
const chosen = order,
  dates = ["24 日 · 五大道", "25 日 · 滨江道", "26 日 · 意风区"];
const active = () => (route === -1 ? chosen : [route]),
  owner = (i) => active().find((n) => routes[n].stops.includes(i)),
  number = (i) => routes[owner(i)].stops.indexOf(i) + 1;
function menu() {
  $("nav").innerHTML =
    "<div class=primary>" +
    ["三天总览", "24 日 五大道", "25 日 滨江道", "26 日 意风区"]
      .map(
        (t, i) =>
          '<button data-route="' +
          (i - 1) +
          '" aria-pressed="' +
          (route === i - 1) +
          '">' +
          t +
          "</button>",
      )
      .join("") +
    "</div>";
}
let full = false;
function fitPoints(ps, dy = 30, top = 0) {
  const xs = ps.map((p) => p[0]),
    ys = ps.map((p) => p[1]),
    w = map.clientWidth,
    h = map.clientHeight,
    l = Math.min(...xs),
    t = Math.min(...ys),
    b = Math.max(...ys),
    e = Math.max(...xs);
  zoom = Math.max(
    0.025,
    Math.min(2, (w - 142) / (e - l), (h - (top ? top + 85 : 160)) / (b - t)),
  );
  cx = (l + e) / 2 + 14 / zoom;
  cy = (t + b) / 2 + (top ? (85 - top) / 2 : dy) / zoom;
  paint();
}
function fit(all = false) {
  full = all;
  const isolated =
    all && filters.size === 1 && [5, 6].some((i) => filters.has(i));
  const ps = all
    ? places.filter((o) => !isolated || filters.has(o.type)).map((o) => o.p)
    : visibleLines().flatMap((n) =>
        routes[n].line.concat(routes[n].stops.map((i) => list[i].p)),
      );
  fitPoints(ps, isolated ? -14 : 30);
}
function paint() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(render);
}
function render() {
  const level =
    !filters.has(5) && (zoom < 0.085 || (full && zoom < 0.13))
      ? "region"
      : "detail";
  if (map.dataset.mapLevel !== level) map.dataset.mapLevel = level;
  let W = map.clientWidth,
    H = map.clientHeight;
  const compact = zoom < 0.32 && !filters.size;
  map.classList.toggle("compact", compact);
  cx = Math.min(3200, Math.max(-6800, cx));
  cy = Math.min(6200, Math.max(-2000, cy));
  let dx = W / 2 - cx * zoom,
    dy = H / 2 - cy * zoom;
  document.querySelectorAll("#track polyline").forEach((el) => {
    el.setAttribute("stroke-width", el.dataset.thick / zoom);
    if (el.dataset.dash)
      el.setAttribute(
        "stroke-dasharray",
        [
          [5, 7],
          [9, 7],
          [3, 7],
        ][el.dataset.dash]
          .map((x) => x / zoom)
          .join(" "),
      );
  });
  directions();
  measurePath.style.strokeWidth = 3.5 / zoom + "px";
  $("#scene").style.transform = `translate(${dx}px,${dy}px) scale(${zoom})`;
  let dots = "",
    wires = "",
    used = [
      [W - 64, 0, W, 190],
      [0, H - 78, W, H],
    ],
    boxes = [],
    priority = (i) => (i === selected ? 100 : hit(i) >= 0 ? 50 : 0);
  let sorted = list
    .filter(
      (o) => !filters.size || filters.has(o.type) || measureIds.includes(o.i),
    )
    .sort((a, b) => priority(b.i) - priority(a.i));
  const clash = (a, b) =>
    a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  for (let o of sorted) {
    let i = o.i,
      hot = hit(i) >= 0,
      pad =
        compact && selected !== i
          ? hot
            ? 15
            : 8
          : mobile() && !hot && selected !== i
            ? 13
            : 19,
      x = o.p[0] * zoom + dx,
      y = o.p[1] * zoom + dy;
    if (x < 0 || y < 0 || x > W || y > H) continue;
    let X = x,
      Y = y,
      found = false;
    for (let rad = 0; rad < 240 && !found; rad += 10) {
      for (let a = 0; a < (rad ? 24 : 1); a++) {
        let u = x + rad * Math.cos((a * Math.PI) / 12),
          v = y + rad * Math.sin((a * Math.PI) / 12),
          rect = [u - pad, v - pad, u + pad, v + pad];
        if (
          u < 21 ||
          v < 21 ||
          u > W - 21 ||
          v > H - 20 ||
          used.some((b) => clash(rect, b))
        )
          continue;
        X = u;
        Y = v;
        used.push(rect);
        found = true;
        break;
      }
    }
    let col = hot ? palette[owner(i)] : colors[o.type];
    if (Math.hypot(X - x, Y - y) > 6)
      wires += `<path d="M${x} ${y}L${X} ${Y}" stroke="${col}" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="3" fill="${col}"/>`;
    dots += `<button data-id=${i} aria-label="${o.name}" title="${o.title}" class="pin ${hot ? "hit" : ""} ${selected === i ? "sel" : ""}" style="--ink:${col};left:${X - 16}px;top:${Y - 16}px;z-index:${priority(i) + 1}">${icon(o.type)}${hot ? `<span class=num>${number(i)}</span>` : ""}${measureIds.includes(i) ? `<span class=measureEnd>${"AB"[measureIds.indexOf(i)]}</span>` : ""}</button>`;
    boxes.push([X, Y, o]);
  }
  let keys =
    filters.size === 1 && filters.has(6)
      ? { tags: "", links: "" }
      : routeTags(dx, dy, W, H, used, clash);
  dots += keys.tags;
  wires += keys.links;
  for (let [x, y, o] of boxes) {
    if (compact && o.i !== selected && hit(o.i) < 0) continue;
    let w = o.name.length * 13 + 14;
    for (let [u, v] of [
      [x + 21, y - 11],
      [x - w - 21, y - 11],
      [x - w / 2, y + 21],
      [x - w / 2, y - 46],
    ]) {
      let rect = [u - 2, v - 1, u + w + 2, v + 25];
      if (u < 3 || v < 3 || u + w > W - 3 || used.some((b) => clash(rect, b)))
        continue;
      used.push(rect);
      dots += `<button tabindex=-1 data-id=${o.i} class="label ${hit(o.i) >= 0 ? "hot" : ""}" style="--ink:${hit(o.i) >= 0 ? palette[owner(o.i)] : colors[o.type]};left:${u}px;top:${v}px">${o.name}</button>`;
      break;
    }
  }
  $("#pins").innerHTML = dots;
  $("#wires").innerHTML = wires;
}
function row(o, lead = "", info = "") {
  return `<button class=stop data-id=${o.i}>${lead ? `<time>${lead}</time>` : ""}${o.ps.length ? `<img alt="" src="${images[o.ps[0]]}">` : icon(o.type)}<span><b>${o.title}</b><small>${info || o.tag}</small>${o.type === 4 ? tubLabel(o) : ""}</span><em>›</em></button>`;
}
function show(html) {
  panel.innerHTML =
    `<div class=row><button id=expand data-do=expand class=pill>${$("main").classList.contains("reading") ? "恢复地图" : "展开阅读"}</button></div>` +
    html;
  panel.scrollTop = 0;
  $("#toast").style.display = "none";
  paint();
}
const meals = [[23, 26, 28, 5, 6, 0], [27, 24], [25]],
  themes = ["洋楼与圣诞灯", "橱窗与热晚餐", "意式小街与河岸"],
  advice = [
    "先拍民园拱廊，沿街挑一家小店，天黑前走到泰安道看树与灯。",
    "从西开向恒隆走，午间逛滨江道，下午买礼物。瓷房子只看外墙即可。",
    "上午逛自由道小店，中午分享披萨，过解放桥到河岸合影。晚车可把整段推迟三小时。",
  ];
const highlights = {
  1: "重点 · 拱廊合影",
  2: "可跳过 · 提前到才吃午饭",
  3: "顺路 · 先农大院的窗饰",
  4: "顺路 · 热饮休息 20 分钟",
  7: "重点 · 教堂庭院",
  8: "重点 · 亮灯街角",
  9: "顺路 · 只看外观",
  10: "重点 · 逛店和小吃",
  11: "可跳过 · 碎瓷细节",
  12: "重点 · 暖身、选礼物",
  13: "重点 · 洋楼与午餐",
  14: "顺路 · 钟盘合影",
  15: "顺路 · 过桥",
  16: "重点 · 河岸回望",
};
function practical(o) {
  const [intro, shot, xmas, best, fee, book, hours] = o.guide;
  return (
    "<div class=field><h3>亮点</h3>" +
    o.good +
    "<h3>怎么拍</h3>" +
    shot +
    "<div class=gold><b>最佳取景</b>　" +
    best +
    "</div><h3>圣诞氛围</h3>" +
    xmas +
    "<dl>" +
    [
      ["门票费用", fee],
      ["预约要求", book],
      [o.type === 4 ? "入住退房" : "开放时间", hours],
    ]
      .map(([t, v]) => "<dt>" + t + "</dt><dd>" + v + "</dd>")
      .join("") +
    "</dl><small>以上为常规参考。圣诞特例以当日公告或预订确认为准。</small><p><b>取舍　</b>" +
    o.bad +
    "</p></div>"
  );
}
function overview() {
  mode = "route";
  selected = -1;
  if (route < 0) return three();
  let a = r();
  show(
    `<div class=tag>${a.label}　/　步行 ${a.km} km</div><h2>${themes[route]}</h2><p>${advice[route]}</p><div class=note>${a.start}</div>${a.stops.map((i, k) => row(list[i], a.times[k], highlights[i] + "　" + (k ? "+" + a.legs[k - 1] + " m" : "起点"))).join("")}<p>${a.end}</p><h3>按需加选</h3>${meals[route].map((i) => chip(i)).join("")}<p class=muted>${["晚餐二选一。提前到可先逛棠礼；更爱白色庭院可用树懒替换翰菩。豆猫只在确认场次后考虑，别误了黄昏。", "11:30 左右在辽宁路吃点热的，晚餐留在恒隆。", "午饭留在意风区。车票早就停在世纪钟，不用再过河。"][route]}</p>${act("all", "显示全部图钉")}${act("hotel", "比较住宿")}`,
  );
}
function directions() {
  const layer = $("#arrows");
  if (+layer.dataset.zoom === zoom) return;
  layer.dataset.zoom = zoom;
  layer.innerHTML = active()
    .map((n) => {
      const length =
        track
          .querySelector('[data-path="' + n + '"] polyline')
          .getTotalLength() * zoom;
      const count = Math.max(2, Math.round(length / 64)),
        duration = length / 28;
      const path = "M" + routes[n].line.join(" L");
      return Array.from(
        { length: count },
        (_, k) => `<g class="direction" data-for="${n}">
   <animateMotion path="${path}" rotate="auto" calcMode="paced" begin="-${(duration * (k + 0.5)) / count}s" dur="${duration}s" repeatCount="indefinite"/>
   <path transform="scale(${1 / zoom})" d="M-6 -6L7 0 -6 6 -3 0Z" fill="${palette[n]}" stroke="white" stroke-width="1.6" stroke-linejoin="round"/>
  </g>`,
      ).join("");
    })
    .join("");
  track.setCurrentTime(0);
}
const palette = ["#ae233a", "#007563", "#3556ad"],
  visibleLines = active;
const code = (n) => "ABC"[n],
  title = (n) => routes[n].label.split("·")[1].trim();
const stroke = (n) =>
  '<i class="sample" style="--c:' + palette[n] + '">' + code(n) + "</i>";
function three() {
  const km = routes.reduce((sum, a) => sum + Number(a.km), 0).toFixed(2);
  show(
    '<div class="tag">天津 · 12.24 — 26</div><h2>一天一片，三条散步线</h2><p>两天主线 4.36 km，含周六共 ' +
      km +
      " km。不含接送、逛店与支线。图钉是选择，不是任务。</p>" +
      routes
        .map(
          (a, i) =>
            "<div class=group><b>" +
            dates[i] +
            (i === 2 ? " · 可选" : "") +
            '</b><button class="compare mainline" data-route="' +
            i +
            '" style="--c:' +
            palette[i] +
            '">' +
            stroke(i) +
            "<b>" +
            themes[i] +
            "</b><small>" +
            a.km +
            " km</small><span>" +
            advice[i] +
            "</span></button></div>",
        )
        .join("") +
      "<div class=note>平安夜把 15:30–17:15 留给安里甘与 12Stay。若小店排队，先放弃进店，不压缩这段时间。</div>" +
      act("hotel", "比较住宿") +
      act("all", "全部点位"),
  );
}
const play = document.createElement("button"),
  track = $("#track");
$(".tools").append(play);
function setMotion(on) {
  if (on) track.unpauseAnimations();
  else track.pauseAnimations();
  play.textContent = on ? "暂停" : "播放";
  play.setAttribute("aria-label", play.textContent + "路线动画");
}
play.onclick = () => setMotion(track.animationsPaused());
setMotion(!matchMedia("(prefers-reduced-motion: reduce)").matches);
function switchLine(i) {
  route = i;
  $("main").classList.remove("reading");
  menu();
  track.setCurrentTime(0);
  track.innerHTML =
    active()
      .map(
        (n) =>
          '<g data-path="' +
          n +
          '">' +
          ["white", palette[n]]
            .map(
              (s, k) =>
                '<polyline points="' +
                routes[n].line.join(" ") +
                '" data-thick="' +
                (k ? 4 : 6) +
                '" stroke="' +
                s +
                '" fill="none" stroke-linejoin="round" stroke-linecap="round"/>',
            )
            .join("") +
          "</g>",
      )
      .join("") + '<g id="arrows"></g>';
  $(".legend b").innerHTML = active()
    .map(
      (n) =>
        '<span style="color:' +
        palette[n] +
        '">' +
        code(n) +
        " " +
        dates[n].split(" · ")[1] +
        "</span>",
    )
    .join("　");
  overview();
  fit();
}
function routeTags(dx, dy, W, H, used, clash) {
  let tags = "",
    links = "";
  for (const n of visibleLines()) {
    const main = active().includes(n),
      line = routes[n].line,
      anchor = [0.46, 0.43, 0.38, 0.15, 0.59, 0.52][n];
    let best = null;
    for (const delta of [0, -0.12, 0.12, -0.24, 0.24, -0.36, 0.36]) {
      let f = anchor + delta;
      if (f < 0 || f >= 1) continue;
      const [a, b] = line[Math.floor(f * line.length)],
        x = dx + a * zoom,
        y = dy + b * zoom;
      if (x < 1 || x > W - 1 || y < 1 || y > H - 1) continue;
      const side = x < W / 2 ? -1 : 1;
      for (let rad = 22; rad < Math.min(305, W); rad += 12) {
        if (best && rad >= best.cost) break;
        for (let j = 0; j < 20; j++) {
          const u = x + side * rad * Math.cos((j * Math.PI) / 10),
            v = y + rad * Math.sin((j * Math.PI) / 10),
            box = [u - 15, v - 15, u + 15, v + 15];
          if (
            u < 18 ||
            u > W - 18 ||
            v < 18 ||
            v > H - 18 ||
            used.some((q) => clash(box, q))
          )
            continue;
          let cost = rad + Math.abs(delta) * 130;
          if (!best || cost < best.cost) best = { u, v, x, y, box, cost };
        }
      }
    }
    if (!best) continue;
    const { x, y, u, v, box } = best;
    used.push(box);
    const c = palette[n];
    links +=
      '<path d="M' +
      x +
      " " +
      y +
      "L" +
      u +
      " " +
      v +
      '" stroke="' +
      c +
      '" stroke-width="1.6"/><circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="3" fill="' +
      c +
      '" stroke="white"/>';
    tags +=
      '<button aria-label="' +
      routes[n].label +
      '" title="' +
      routes[n].label +
      '" class="key ' +
      (main ? "mainline" : "") +
      '" data-route="' +
      n +
      '" style="--c:' +
      c +
      ";left:" +
      (u - 13) +
      "px;top:" +
      (v - 13) +
      'px">' +
      code(n) +
      "</button>";
  }
  return { tags, links };
}
const prep = $("#prep"),
  hotelGroups = [
    [36, 22, 19, 17, 21, 20],
    [35, 29, 30, 31],
  ],
  lodgings = hotelGroups.flat().map((i) => list[i]),
  hotelNames = ["舒适与预算", "五星档"],
  hotelPrices = { 17: "400–550", 19: "450–600" };
const hotelNo = (i) => hotelGroups.flat().indexOf(i) + 1;
let room = 36;
function tubLabel(o) {
  return (
    '<span class="tb ' +
    o.tub.state +
    '">' +
    { yes: "有浴缸", check: "浴缸需确认", unknown: "浴缸未确认" }[o.tub.state] +
    " · " +
    o.tub.style +
    "</span>"
  );
}
function tubCard(o) {
  return (
    '<div class="tubcard ' +
    o.tub.state +
    '">' +
    tubLabel(o) +
    "<small>" +
    o.roomType +
    "</small><p>" +
    o.tub.detail +
    "</p>" +
    o.tub.links
      .map(
        ([label, n]) =>
          '<button class="pill" data-slide="' +
          n +
          '">' +
          label +
          " ↗</button>",
      )
      .join("") +
    "</div>"
  );
}
function setupPrep() {
  prep.innerHTML = `<div class=prepbar><button data-prep=rooms>住宿比较</button><button data-prep=todo>行前清单</button><button data-prep=exit>返回地图 →</button></div>
 <div class=paper><section id=rooms><small>WHERE TO STAY　/　五大道 · 滨江道 · 海河两岸</small><h2>两晚住哪里？先选房型，再比回程</h2>
 <p><b>12 月 24 日 · 暂定贵州路白玉兰</b><br><b>12 月 25 日 · 暂定五大道希尔顿欢朋</b>；如果第二晚更想泡澡、看河景，可比较海河东岸的万达文华。<br><button class=pill data-do=breakfast>在地图上看早餐 →</button><br><b>浴缸按所列房型判断：</b>绿色为平台明确标注，金色为配图可见但需确认，灰色为未确认，按淋浴房考虑。面积指客房，非浴缸尺寸。</p>
 <div class=hotelTabs>${hotelNames.map((name, k) => `<button data-tier="${k}">${name} · ${hotelGroups[k].length}</button>`).join("")}</div>
 <div class=staygrid><div><div class=roommap><img alt="天津酒店分布 · 高德地图">${lodgings.map((o) => `<button data-room=${o.i} style="left:calc(${(o.p[0] - 100) / 25.8}% + ${o.i === 31 ? 13 : o.i === 21 || o.i === 29 ? -13 : 0}px);top:${(o.p[1] - 540) / 19.6}%" aria-label="定位${o.name}">${hotelNo(o.i)}</button>`).join("")}${[1, 8, 9, 12].map((i) => `<span style="left:${(list[i].p[0] - 100) / 25.8}%;top:${(list[i].p[1] - 540) / 19.6}%">${list[i].name}</span>`).join("")}<small>高德地图 · 北向上</small></div><div class=roomhead><span>回酒店 · 步行约</span><span>12Stay</span><span>恒隆</span></div>${lodgings.map((o) => `<button class=roomrow data-room=${o.i}><b>${hotelNo(o.i)}　${o.name}<small>${o.roomType}</small>${tubLabel(o)}</b><span>${o.walk[1]} 分</span><span>${o.walk[3]} 分</span></button>`).join("")}<small>按步行路网估算，酒店入口与临时管制会影响实际时间。相邻图钉略错开。切换组别查看其他酒店，行程地图保留全部 ${lodgings.length} 家。</small><div class=note><b>先核对，再付款</b><p>五星档含挂牌五星及平台五钻；四钻为携程等级。房价栏为每晚含税心理价位，非圣诞报价。实际比较 12 月 24–26 日两人两晚同早餐、同退改条件的总价。</p></div></div><div id=feature></div></div>
 <details><summary>筛选依据与装修提醒</summary>优先有窗、两人能放开行李、住客反馈较好的房型。点位和房型图取自携程，面积交叉参考 Trip.com、永安旅遊。审核时看到君隆威斯汀的翻新提示覆盖 12 月 24–26 日，涉及部分客房和公共区域；即使位置方便，也先不列入。清洁、异味、噪音等是个别评价线索，不代表每间房。</details></section>
 <section id=todo><small>BEFORE YOU GO　/　12 月 24 — 26 日</small><h2>从订房到返程</h2><p>平安夜在五大道看洋楼和街灯，圣诞节逛滨江道，周六的意风区与海河可整天取消。先决定住一晚还是两晚，再确认返程车站。</p>
 <div class=checkgrid>${[
   [
     "现在 · 先锁定时间",
     "挑一间可取消的房，比较两晚含税价、早餐和押金。确认 13:00 前能否寄存。",
     "预订 24 日约 18:00 的晚餐。起士林看老字号西餐，香溢适合正式约会；问是否只售套餐、是否另收服务费。",
   ],
   [
     "12 月 21 日 · 核对节日安排",
     "问安里甘室内预约、12Stay 拍照区域与最低消费。约不到室内就拍外观。",
     "豆猫先问 18522049809，恒隆看商场公告。没有当日飘雪场次就不专程等。",
   ],
   [
     "12 月 23 日 · 打包与交通",
     "查天气、风力与临时交通管制。带薄手套、暖手贴、充电宝和能走路的鞋。",
     "保存酒店入口和寄存凭证，核对天津站、天津西站等实际车站。若 24 日 15:30 才到，直接去安里甘。",
   ],
   [
     "离店当天 · 留出取箱时间",
     "从发车时间倒推：回酒店车程＋取箱 15 分钟＋到车站车程＋进站 45 分钟＋堵车余量。",
     "只住一晚就在 25 日早上退房寄存；周六若从天津站走，赶时间可在世纪钟结束，不用过桥。",
   ],
 ]
   .map(
     ([t, ...items]) =>
       `<article><h3>${t}</h3>${items.map((v) => `<label><input type=checkbox><span>${v}</span></label>`).join("")}</article>`,
   )
   .join("")}</div><small>勾选只在本次打开期间保留。</small>
 <div class=note><h3>两人预算示例</h3>住两晚加周六半天，餐饮和交通按两人约 1,000 元预留，再加酒店实际总价。若每晚 600 元，合计约 2,200 元；每晚 1,300 元则约 3,600 元。另计往返车票、门票和节日套餐溢价。</div>
 <h3>订前给酒店打个电话</h3>“两位成人，24 日中午到。这个房型是朝室外的真窗吗？能否安排无烟、远离电梯、无明显异味的房间？暖气能调温吗？指定房型有独立浴缸吗？热水和排水是否正常，入住前能否重点清洁浴缸？观景浴室有隐私帘吗？当天有施工吗？13 点前能否寄存两只箱子？”
 <p><small>路线采用高德底图与 OSRM 步行路网。现场开放和管制优先。<a href="https://www.openstreetmap.org/copyright">OSM 许可</a></small></p></section></div>`;
  $(".roommap img").src = $(".basemap").src;
}
function focusRoom(id) {
  room = id;
  const o = list[id],
    tier = hotelGroups.findIndex((g) => g.includes(id)),
    price = o.price || hotelPrices[id];
  prep
    .querySelectorAll("[data-tier]")
    .forEach((b) => b.setAttribute("aria-pressed", +b.dataset.tier === tier));
  prep.querySelectorAll("[data-room]").forEach((b) => {
    b.hidden = !hotelGroups[tier].includes(+b.dataset.room);
    b.setAttribute("aria-pressed", +b.dataset.room === id);
  });
  $("#feature").innerHTML =
    `<small>${hotelNo(id)}　/　${hotelNames[tier]} · ${o.tag}</small><h3>${o.title}</h3><p>${o.addr}</p>${tubCard(o)}<button class=locate data-locate=${id}>在行程地图上查看 →</button> <button class=pill data-prep=rooms>返回对比表 ↑</button>${gallery(o)}<div class=gold>${price ? "¥" + price : "待查指定日期房价"}${price ? " / 晚 · 比价参考，非报价" : ""}</div><div class=note><b>${o.roomType}</b><br>步行约 · 民园 ${o.walk[0]} 分钟　西开 ${o.walk[2]} 分钟<br>12Stay ${o.walk[1]} 分钟　恒隆 ${o.walk[3]} 分钟　起士林 ${o.walk[4]} 分钟</div><p>${o.guide[0]}</p><div class=gold>${o.guide[6]}</div><p><b>住在这里</b>　${o.good}</p><p><b>订前留意</b>　${o.bad}</p><a href="${o.url}" target=_blank rel=noopener>查看房型、当日价格与退改条款 ↗</a>`;
}
function closePrep() {
  prep.hidden = true;
  $("main").inert = false;
  $("header").inert = false;
  $("nav").inert = false;
}
function prepare(tab) {
  if (!prep.children.length) setupPrep();
  if (prep.hidden) {
    if (list[selected]?.type === 4) room = selected;
    focusRoom(room);
  }
  prep.hidden = false;
  $("main").inert = true;
  $("header").inert = true;
  $("nav").inert = true;
  prep.querySelectorAll("section").forEach((s) => (s.hidden = s.id !== tab));
  prep
    .querySelectorAll("[data-prep]")
    .forEach((b) => b.setAttribute("aria-pressed", b.dataset.prep === tab));
  prep.scrollTop = 0;
  prep.querySelector("[data-prep=" + tab + "]").focus();
}
prep.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.tier != null) {
    focusRoom(hotelGroups[+d.tier][0]);
  } else if (d.prep) {
    if (d.prep === "exit") closePrep();
    else prepare(d.prep);
  } else if (d.room) {
    focusRoom(+d.room);
    if (mobile()) $("#feature").scrollIntoView({ block: "start" });
  } else if (d.locate) {
    closePrep();
    $("main").classList.remove("reading");
    select(+d.locate);
    cx = list[room].p[0];
    cy = list[room].p[1];
    zoom = Math.max(0.55, Math.min(1.25, map.clientWidth / 650));
    paint();
  }
});

function amapFromHere(o) {
  // Keep the existing place lookup for reference pins that do not identify a reliable arrival point.
  if (o.breakfast?.approximate || [2, 27, 38, 47].includes(o.i)) return "";
  const to = encodeURIComponent([...o.coord, o.title].join(","));
  return `<p><a class="pill amap-start" href="https://uri.amap.com/navigation?to=${to}&mode=walk&callnative=1&src=tianjin-guide" target=_blank rel=noopener>从我这里导航 ↗</a> <small>高德 · 默认步行</small></p>`;
}
function breakfastDetails(o) {
  const b = o.breakfast,
    hotel = list[b.hotel];
  return `<div class=note>${b.walk}</div><div class=field><dl><dt>营业时间</dt><dd>${b.hours} · 出发前复核</dd><dt>口碑</dt><dd>${b.score}</dd><dt>用餐环境</dt><dd>${b.setting}</dd></dl><p>${o.addr}<br><a href="tel:${b.phone}">${b.phone}</a></p><p><a target=_blank rel=noopener href="https://uri.amap.com/${b.approximate ? "search?keyword=" + encodeURIComponent(o.title) + "&city=天津" : `navigation?from=${hotel.coord}&to=${o.coord}&mode=walk`}">${b.approximate ? "在高德查门店" : `从${hotel.name}步行导航`} ↗</a></p><p>${b.sources.map(([label, url]) => `<a target=_blank rel=noopener href="${url}">${label} ↗</a>`).join("　")}</p></div>`;
}
function select(i) {
  if (measuring) return measurePoint(i);
  if (filters.size && !filters.has(list[i].type)) filterType(list[i].type);
  let back = mode === "index";
  mode = "detail";
  selected = i;
  let o = list[i],
    k = hit(i),
    matches = order.filter((n) => routes[n].stops.includes(i)),
    pos = o.p;
  let near = r()
    .stops.map((j) => [
      j,
      Math.hypot(pos[0] - list[j].p[0], pos[1] - list[j].p[1]) * 1.85,
    ])
    .sort((a, b) => a[1] - b[1])[0];
  let dest = [2, 27].includes(i)
    ? "search?keyword=" +
      encodeURIComponent(
        ["天津山枫餐厅河北路318号", "天津辽宁路小吃街"][[2, 27].indexOf(i)],
      ) +
      "&city=天津"
    : "marker?position=" + o.coord + "&name=" + encodeURIComponent(o.title);
  show(
    `<div class=row>${act("back", "← 路线建议")}${o.type === 4 ? act("hotel", "住宿比较") : act(back ? "last" : "index", "点位清单")}</div><h2>${o.title}</h2><span class=tag>${types[o.type]}　·　${highlights[i] || o.tag}</span>${o.type === 4 ? tubCard(o) : ""}<p>${o.guide[0]}</p>${amapFromHere(o)}${
      o.breakfast
        ? breakfastDetails(o)
        : o.type === 6
          ? `<div class=note>${o.addr}</div><p><a target=_blank rel=noopener href="${o.url}">在高德查看车站 ↗</a></p>${act("zoomStation", "放大车站周边")}`
          : `<div class=note>${
              o.type === 4
                ? "步行至民园约 " +
                  o.walk[0] +
                  " 分钟，至西开约 " +
                  o.walk[2] +
                  " 分钟"
                : k >= 0
                  ? active()
                      .filter((n) => routes[n].stops.includes(i))
                      .map(
                        (n) =>
                          routes[n].label +
                          " · 第 " +
                          (routes[n].stops.indexOf(i) + 1) +
                          " 站 · " +
                          routes[n].times[routes[n].stops.indexOf(i)],
                      )
                      .join("<br>")
                  : `本线未安排 · 离${list[near[0]].name}直线约 ${Math.max(50, Math.round(near[1] / 50) * 50)} 米，不是步行距离`
            }</div>${gallery(o)}${practical(o)}<p>${o.addr}<br><a target=_blank href="https://uri.amap.com/${dest}" rel=noopener>在高德查看 ↗</a></p>`
    }${matches.length ? "<h3>经过这里的路线</h3>" + matches.map(routeBtn).join("") : ""}${o.type === 4 ? act("hotel", "比较全部住宿") : ""}`,
  );
  if (
    (o.type === 5 || o.type === 6) &&
    filters.size === 1 &&
    filters.has(o.type)
  )
    fit(true);
  else if (
    back ||
    Math.abs(pos[0] - cx) * zoom > map.clientWidth / 2 - 35 ||
    Math.abs(pos[1] - cy) * zoom > map.clientHeight / 2 - 60
  ) {
    cx = pos[0];
    cy = pos[1];
    zoom = Math.max(0.85, zoom);
  }
  paint();
}
function index(cat = -1) {
  mode = "index";
  category = cat;
  selected = -1;
  show(
    `<div class=row><h3>全部 ${places.length} 个点位</h3>${act("back", "路线建议")}</div><input aria-label="搜索地点" placeholder="搜店名、地名、地址"><p>${["全部", ...types].map((n, k) => `<button data-cat=${k - 1} class=pill>${category === k - 1 ? "✓ " : ""}${n}</button>`).join("")}</p><div id=results></div>`,
  );
  const entries =
    cat === 5
      ? places.toSorted(
          (a, b) =>
            (a.breakfast?.meters ?? Infinity) -
            (b.breakfast?.meters ?? Infinity),
        )
      : places;
  let search = () => {
    let q = $("input").value.trim().toLowerCase();
    $("#results").innerHTML =
      entries
        .filter(
          (o) =>
            (cat < 0 || o.type === cat) &&
            (o.title + o.name + o.addr).toLowerCase().includes(q),
        )
        .map((o) =>
          row(
            o,
            "",
            (hit(o.i) >= 0
              ? owner(o.i) + 24 + " 日第 " + number(o.i) + " 站 · "
              : "") + (o.breakfast ? o.breakfast.walk : o.tag),
          ),
        )
        .join("") || "没有匹配点位。";
  };
  $("input").oninput = search;
  search();
}
function guide() {
  prepare("todo");
}
function gallery(o) {
  return `${
    o.ps.length
      ? `<div class=photos>${o.ps
          .slice(0, 3)
          .map(
            (n, j) =>
              `<button data-slide=${j}><img alt="${o.title} ${j + 1}" src="${images[n]}">${j === 2 && o.ps.length > 3 ? "<span>共 " + o.ps.length + " 张</span>" : ""}</button>`,
          )
          .join("")}</div>`
      : ""
  }<small>${o.original ? o.credit : o.more}　<a target=_blank rel=noopener href="${o.url}">${o.url.includes("ctrip.com") ? "携程详情" : o.url.includes("amap.com") ? "高德地点" : o.url.includes("ly.com") ? "同程游记" : "查看详情"} ↗</a></small>`;
}
function zoomAt(f, x = map.clientWidth / 2, y = map.clientHeight / 2) {
  full = false;
  let z = Math.max(0.025, Math.min(3.2, zoom * f));
  cx += (x - map.clientWidth / 2) * (1 / zoom - 1 / z);
  cy += (y - map.clientHeight / 2) * (1 / zoom - 1 / z);
  zoom = z;
  paint();
}
function photo(n) {
  const o = list[prep.hidden ? selected : room],
    size = o.ps.length;
  slide = (n + size) % size;
  const img = modal.querySelector("img");
  img.src = images[o.ps[slide]];
  img.alt = o.title + " 第 " + (slide + 1) + " 张";
  $("#photoName").textContent = o.title;
  $("#count").textContent = slide + 1 + " / " + size;
  $("#caption").textContent = slide < o.original ? o.credit : o.more;
  if (!modal.open) {
    $("#strip").innerHTML = o.ps
      .map(
        (p, j) =>
          '<button data-slide="' +
          j +
          '" aria-label="查看第 ' +
          (j + 1) +
          ' 张"><img alt="" src="' +
          images[p] +
          '"></button>',
      )
      .join("");
    modal.showModal();
  }
  Array.from($("#strip").children).forEach((el, j) =>
    el.setAttribute("aria-pressed", j === slide),
  );
  $("#strip").children[slide].scrollIntoView({
    block: "nearest",
    inline: "nearest",
  });
}
modal.addEventListener("click", (e) => {
  if (!e.target.closest("button,img,#caption,#photoName,#count")) modal.close();
});
modal.addEventListener("close", () => $("#strip").replaceChildren());
const measureCard = $("#measureCard"),
  measureStatus = $("#measureStatus"),
  measurePath = $("#measurePath");
const measureModes = {
  foot: ["步行", "不含进站安检"],
  car: ["驾车", "不含实时路况、停车及进站安检"],
};
let measuring = false,
  measureMode = "foot",
  measureIds = [],
  measureRequest,
  measureTimer,
  lastMeasure = 0;
function cancelMeasurement() {
  clearTimeout(measureTimer);
  measureTimer = null;
  measureRequest?.abort();
  measureRequest = null;
  measurePath.removeAttribute("points");
  $("#measureExternal").hidden = true;
}
function resetMeasure() {
  cancelMeasurement();
  measureIds = [];
  measureStatus.textContent = "点选起点图钉，也可从点位清单选择。";
  paint();
}
function toggleMeasure() {
  measuring = !measuring;
  resetMeasure();
  measureCard.hidden = !measuring;
  map.dataset.measuring = measuring;
  $(".tools [data-do=measure]").setAttribute("aria-pressed", measuring);
}
function chooseMeasureMode(mode) {
  if (!Object.hasOwn(measureModes, mode) || mode === measureMode) return;
  measureMode = mode;
  map.dataset.measureMode = mode;
  measureCard
    .querySelectorAll("[data-measure-mode]")
    .forEach((button) =>
      button.setAttribute("aria-pressed", mode === button.dataset.measureMode),
    );
  if (measureIds.length === 2) queueMeasurement();
}
function measurePoint(i) {
  if (measureRequest || measureTimer) return;
  if (measureIds.length === 2) resetMeasure();
  if (measureIds[0] === i) {
    measureStatus.textContent =
      "起点：" + list[i].name + "。请选择另一个图钉。";
    return;
  }
  measureIds.push(i);
  paint();
  if (measureIds.length === 2) queueMeasurement();
  else measureStatus.textContent = "起点：" + list[i].name + "。再选终点。";
}
function queueMeasurement() {
  cancelMeasurement();
  const [a, b] = measureIds.map((i) => list[i]),
    mode = measureMode;
  measureStatus.textContent =
    a.name + " → " + b.name + " · 正在查找" + measureModes[mode][0] + "路网…";
  // The public OSRM service allows at most one request per second.
  measureTimer = setTimeout(
    () => {
      measureTimer = null;
      requestMeasurement(a, b, mode);
    },
    Math.max(0, 1100 - (Date.now() - lastMeasure)),
  );
}
async function requestMeasurement(a, b, mode) {
  const label = a.name + " → " + b.name,
    [kind, limit] = measureModes[mode];
  const input = [a, b].map((o) =>
    coordtransform.gcj02towgs84(...o.coord).map((n) => n.toFixed(7)),
  );
  const external = $("#measureExternal");
  external.href =
    "https://www.openstreetmap.org/directions?engine=fossgis_osrm_" +
    mode +
    "&route=" +
    encodeURIComponent(input.map((x) => [...x].reverse().join(",")).join(";"));
  external.textContent = "在 OSM 查" + kind + " ↗";
  external.hidden = false;
  const request = (measureRequest = new AbortController());
  lastMeasure = Date.now();
  const timeout = setTimeout(() => request.abort(), 12000);
  try {
    const response = await fetch(
      "https://routing.openstreetmap.de/routed-" +
        mode +
        "/route/v1/driving/" +
        input.join(";") +
        "?overview=simplified&geometries=geojson&steps=false",
      { signal: request.signal },
    );
    if (!response.ok) throw Error("HTTP " + response.status);
    const { code, routes: results, waypoints } = await response.json();
    if (measureRequest !== request) return;
    if (code === "NoRoute" || code === "NoSegment") {
      measureStatus.textContent =
        label + " · 未查到" + kind + "路线，不显示直线距离。";
      return;
    }
    const result = results?.[0],
      line = result?.geometry?.coordinates;
    if (
      code !== "Ok" ||
      !line?.length ||
      !Number.isFinite(result.distance) ||
      !Number.isFinite(result.duration)
    )
      throw Error("Invalid route");
    if (waypoints?.some((w) => w.distance > 150)) {
      measureStatus.textContent =
        label + " · 图钉离可用" + kind + "路网太远，请核对入口。";
      return;
    }
    const points = line.map((x) => project(coordtransform.wgs84togcj02(...x)));
    measurePath.setAttribute(
      "points",
      points.map((p) => p.join(",")).join(" "),
    );
    const dist =
      result.distance < 1000
        ? Math.round(result.distance) + " 米"
        : (result.distance / 1000).toFixed(2) + " 公里";
    measureStatus.textContent =
      label +
      " · " +
      kind +
      "约 " +
      dist +
      " / " +
      Math.max(1, Math.round(result.duration / 60)) +
      " 分钟（路网估算，" +
      limit +
      "）";
    full = false;
    fitPoints([...points, a.p, b.p], 0, measureCard.offsetHeight + 28);
  } catch {
    if (measureRequest === request)
      measureStatus.textContent =
        label + " · " + kind + "路网暂不可用，请稍后重试。不显示直线距离。";
  } finally {
    clearTimeout(timeout);
    if (measureRequest === request) measureRequest = null;
  }
}

const actions = {
  zoomStation: () => {
    const station = list[selected];
    if (station?.type === 6) {
      [cx, cy] = station.p;
      zoom = 0.72;
      full = false;
      paint();
    }
  },
  measure: toggleMeasure,
  resetMeasure: () => resetMeasure(),
  breakfast: () => {
    closePrep();
    filters.clear();
    filterType(5);
    index(5);
  },
  plus: () => zoomAt(1.4),
  minus: () => zoomAt(1 / 1.4),
  all: () => fit(true),
  fit: () => fit(),
  back: () => {
    overview();
    fit();
  },
  hotel: () => prepare("rooms"),
  last: () => index(category),
  index: () => index(),
  next: () => photo(slide + 1),
  prev: () => photo(slide - 1),
  close: () => modal.close(),
  expand: () => {
    $("main").classList.toggle("reading");
    $("#expand").textContent = $("main").classList.contains("reading")
      ? "恢复地图"
      : "展开阅读";
  },
};
$("#listButton").onclick = () => index();
$("#guide").onclick = guide;
let fingers = new Map(),
  drag = false,
  last,
  dist,
  ignore = 0;
function gesture() {
  let [a, b] = fingers.values();
  return b
    ? [
        (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2,
        Math.hypot(a[0] - b[0], a[1] - b[1]),
      ]
    : a;
}
map.onpointerdown = (e) => {
  if (e.target.closest(".tools,.legend,#measureCard,.credit")) return;
  if (!fingers.size) {
    drag = false;
    ignore = 0;
  }
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  last = gesture();
};
map.onpointermove = (e) => {
  if (!fingers.has(e.pointerId)) return;
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  let p = gesture(),
    x = p[0] - last[0],
    y = p[1] - last[1];
  if (!drag && Math.hypot(x, y) < 5 && fingers.size === 1) return;
  drag = true;
  full = false;
  map.setPointerCapture(e.pointerId);
  cx -= x / zoom;
  cy -= y / zoom;
  if (p[2] && last[2]) {
    let b = map.getBoundingClientRect();
    zoomAt(p[2] / last[2], p[0] - b.left, p[1] - b.top);
  }
  last = p;
  paint();
};
map.onpointerup = map.onpointercancel = (e) => {
  fingers.delete(e.pointerId);
  last = gesture();
  if (drag) ignore = Date.now() + 300;
};
map.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    let b = map.getBoundingClientRect();
    zoomAt(Math.exp(-e.deltaY * 0.002), e.clientX - b.left, e.clientY - b.top);
  },
  { passive: false },
);
document.onclick = (e) => {
  if (
    map.contains(e.target) &&
    Date.now() < ignore &&
    !e.target.closest(".tools,.legend,#measureCard,.credit")
  )
    return;
  let b = e.target.closest("button");
  if (!b) {
    if (map.contains(e.target)) overview();
    return;
  }
  let d = b.dataset;
  if (d.type != null) filterType(+d.type);
  else if (d.measureMode) chooseMeasureMode(d.measureMode);
  else if (d.do) actions[d.do]();
  else if (d.route != null) switchLine(+d.route);
  else if (d.id != null) select(+d.id);
  else if (d.cat != null) index(+d.cat);
  else if (d.slide != null) photo(+d.slide);
};
document.onkeydown = (e) => {
  if (modal.open) {
    if (e.key === "Escape") {
      e.preventDefault();
      modal.close();
    } else if (e.key === "ArrowRight") photo(slide + 1);
    if (e.key === "ArrowLeft") photo(slide - 1);
  } else if (e.key === "Escape") {
    if (!prep.hidden) closePrep();
    else if (measuring) toggleMeasure();
    else overview();
  }
};
window.onresize = () => fit(full);
switchLine(-1);
