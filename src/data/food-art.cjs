// Original top-down dish illustrations; never presented as restaurant photos.
const ellipse = (x, y, rx, ry, fill) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
const path = (d, fill, stroke = "none", width = 1) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const repeat = (n, draw) =>
  Array.from({ length: n }, (_, i) => draw(i)).join("");
const turn = (angle, x, y, art) =>
  `<g transform="rotate(${angle} ${x} ${y})">${art}</g>`;
const box = (x, y, w, h, color) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${color}"/>`;
const herb = (x, y) => turn(-28, x, y, ellipse(x, y, 4, 9, "#49764e"));
const crumbs = (n, color) =>
  repeat(n, (i) => {
    const a = i * 2.4,
      r = Math.sqrt((i + 1) / n);
    return ellipse(
      160 + Math.cos(a) * r * 68,
      105 + Math.sin(a) * r * 49,
      1 + (i % 3),
      1.4,
      color,
    );
  });
const broth = (fill) => ellipse(160, 105, 78, 56, fill);
const fillings = (color) =>
  repeat(10, (i) => {
    const x = 119 + (i % 4) * 23 + Math.floor(i / 4) * 6;
    const y = 75 + Math.floor(i / 4) * 26 + (i % 2) * 5;
    return turn(i * 19, x, y, box(x - 9, y - 7, 18, 14, color));
  });
const crust = (x, y, color) =>
  ellipse(x, y + 3, 29, 22, "#a84f21") + ellipse(x, y, 29, 21, color);
const slices = (color) =>
  repeat(5, (i) =>
    turn(
      -23,
      106 + i * 25,
      106,
      box(88 + i * 25, 83, 37, 46, color) +
        path(`M${95 + i * 25} 94h22`, "none", "#ffe1a0", 2),
    ),
  );
const dishes = {
  bao: () =>
    [
      [125, 86],
      [196, 87],
      [161, 130],
    ]
      .map(
        ([x, y]) =>
          ellipse(x, y + 4, 30, 25, "#cbb48e") +
          ellipse(x, y, 29, 24, "#fff0ce") +
          repeat(7, (i) =>
            turn(
              i * 51,
              x,
              y,
              path(`M${x} ${y}q-11 -5 -8 -17`, "none", "#c2a778", 1.5),
            ),
          ),
      )
      .join(""),
  pastry: () =>
    crust(133, 91, "#da9648") +
    crust(186, 121, "#e5af5d") +
    path("M154 117q29 8 60 0", "none", "#81472b", 4) +
    crumbs(26, "#ffe4a8"),
  dice: () =>
    broth("#a85531") +
    fillings("#71351d") +
    crumbs(26, "#deb66e") +
    herb(145, 84) +
    herb(190, 124),
  fish: () =>
    path(
      "M97 104q44-57 105-18l29-14-6 28 8 28-33-15q-57 41-103-9Z",
      "#d58b39",
      "#903e24",
      3,
    ) +
    repeat(5, (i) =>
      path(`M${132 + i * 13} 83q15 17 2 38`, "none", "#fbc575", 2),
    ) +
    ellipse(111, 101, 3, 3, "#43251c") +
    herb(178, 93),
  tofu: () =>
    broth("#aa5935") +
    fillings("#f5cb79") +
    crumbs(38, "#813d29") +
    herb(150, 100) +
    herb(199, 110),
  gaba: () =>
    broth("#8d4b28") +
    repeat(14, (i) => {
      const x = 110 + (i % 5) * 23,
        y = 77 + Math.floor(i / 5) * 25;
      return turn(
        i * 31,
        x,
        y,
        path(`M${x - 10} ${y}q12 -10 26 0l-2 7q-14-8-25 0Z`, "#daa85d"),
      );
    }) +
    herb(151, 92) +
    herb(168, 102) +
    herb(184, 124),
  fried: () =>
    crust(124, 92, "#d58932") +
    crust(177, 80, "#e7aa43") +
    crust(176, 127, "#cf7a2c") +
    crumbs(40, "#fbc45e") +
    path("M154 131q21-12 43-6", "none", "#8e3b2b", 4),
  twist: () =>
    [-25, 13, 44]
      .map((dy) =>
        turn(
          -16,
          160,
          105 + dy,
          repeat(11, (i) =>
            turn(
              35,
              108 + i * 10,
              105 + dy,
              ellipse(
                108 + i * 10,
                105 + dy,
                8,
                13,
                i % 2 ? "#edb75a" : "#b76628",
              ),
            ),
          ),
        ),
      )
      .join(""),
  pizza: () =>
    ellipse(160, 105, 74, 59, "#bf8037") +
    ellipse(160, 105, 65, 50, "#b54a29") +
    ellipse(160, 105, 59, 45, "#f1bb59") +
    repeat(9, (i) =>
      ellipse(
        160 + 41 * Math.cos(i * 0.7),
        105 + 32 * Math.sin(i * 0.7),
        9,
        6,
        "#b94d39",
      ),
    ) +
    herb(149, 97) +
    herb(179, 109) +
    crumbs(20, "#f8e3a8"),
  roast: () =>
    slices("#994f2b") +
    ellipse(207, 135, 14, 8, "#7b3930") +
    herb(123, 131) +
    herb(137, 128),
  rice: () =>
    broth("#83522c") +
    ellipse(160, 103, 55, 37, "#f3d9a1") +
    crumbs(52, "#fff0c6") +
    repeat(9, (i) => {
      const x = 124 + (i % 3) * 30,
        y = 79 + Math.floor(i / 3) * 24;
      return turn(
        i * 29,
        x,
        y,
        path(`M${x - 5} ${y}q13-12 24 0q-10 7-24 0Z`, "#b15b3b"),
      );
    }) +
    herb(157, 111),
  hotpot: () =>
    ellipse(82, 105, 18, 14, "#857362") +
    ellipse(238, 105, 18, 14, "#857362") +
    ellipse(160, 105, 85, 62, "#877a65") +
    broth("#c78c42") +
    ellipse(160, 105, 23, 18, "#ddae63") +
    repeat(8, (i) => {
      const x = 160 + 54 * Math.cos(i * 0.8),
        y = 105 + 39 * Math.sin(i * 0.8);
      return turn(
        i * 45,
        x,
        y,
        ellipse(x, y, 15, 8, i % 2 ? "#b65343" : "#efd2a4"),
      );
    }) +
    herb(155, 108) +
    herb(175, 101),
  cutlet: () =>
    slices("#c67a2d") +
    repeat(11, (i) =>
      ellipse(
        174 + (i % 5) * 6,
        62 + Math.floor(i / 5) * 7,
        11,
        3,
        i % 2 ? "#a9b971" : "#e0e3ab",
      ),
    ) +
    crumbs(34, "#f2c877"),
  wellington: () =>
    turn(
      -14,
      155,
      105,
      ellipse(155, 105, 59, 41, "#ad6029") +
        ellipse(155, 105, 52, 35, "#e6a748") +
        ellipse(155, 105, 41, 28, "#5c3a2a") +
        ellipse(155, 105, 34, 22, "#c16f62") +
        ellipse(155, 105, 24, 15, "#d68670"),
    ) + herb(206, 132),
  soup: () =>
    broth("#dca650") +
    ellipse(156, 100, 59, 39, "#edbd66") +
    ellipse(130, 102, 22, 14, "#f9d496") +
    ellipse(174, 114, 22, 13, "#cc8347") +
    crumbs(28, "#fee4a7") +
    herb(153, 85) +
    herb(191, 111),
};
module.exports = (kind) => {
  const art = dishes[kind]();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="210" viewBox="0 0 320 210"><rect width="320" height="210" fill="#d5b78f"/>${repeat(15, (i) => path(`M0 ${i * 15}q148 -7 320 2`, "none", "#c3a77f", 1))}<path d="M228 19l90 37v148l-89-37Z" fill="#a76c56" opacity=".55"/>${ellipse(163, 113, 100, 76, "#a58a69")}${ellipse(160, 105, 100, 76, "#fff4dd")}${ellipse(160, 105, 91, 67, "#e6d3ac")} ${ellipse(160, 105, 87, 63, "#f8edd6")}${art}</svg>`;
  return "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");
};
