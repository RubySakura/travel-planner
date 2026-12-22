# 天津圣诞出游计划

保留原手册的三日路线、离线地图、分类筛选、住宿比较、浴缸资料、早餐与天津站、照片预览、行前清单和联网路网测距。使用 Vite + 原生 JavaScript ES 模块，不引入额外 UI 框架。

## 使用

环境：Node.js >= 22.12、npm。浏览器自动化测试默认使用已安装的 Google Chrome。

```sh
npm ci
npm run dev       # 本地开发与热更新
npm run build     # 生成 dist/index.html，并自动检查单文件约束
npm test          # 构建 + 数据验证 + 桌面/触屏浏览器测试
npm run format    # 统一格式
npm run format:check
npm run preview   # 用 HTTP 预览构建结果
```

最终只需复制 **`dist/index.html`**，可直接用现代浏览器打开，无需一起复制任何目录。图片、底图、字体、CSS、JavaScript 和行程数据全部内嵌；当前文件约 49 MiB，主要来自原有照片与离线地图，不是框架代码。

## 在线访问与离线下载

- 在线站点：**https://rubysakura.github.io/travel-planner/**
- 下载页面：**https://github.com/RubySakura/travel-planner/releases/latest**
- 最新 HTML 直链：**https://github.com/RubySakura/travel-planner/releases/latest/download/travel-planner.html**

`.github/workflows/publish.yml` 在 GitHub Actions 中安装依赖、检查格式、执行全部测试并构建，成功后才发布：

- 推送到 `main`：自动更新 GitHub Pages；也可以在 Actions 中手动运行。
- 推送 `v*` 版本标签：创建 GitHub Release，上传 `travel-planner.html` 离线附件。已存在的同名版本重跑时只更新附件。
- Pages 展示 `main` 最新内容；Release 保留对应标签的版本，两者不一定相同。
- 仓库 Settings → Pages 的 Source 必须为 **GitHub Actions**。构建文件仍不提交到源码仓库。

发布新版本示例（先提交并推送需要发布的代码）：

```sh
git tag v1.0.1
git push origin v1.0.1
```

站点和下载文件公开可访问，请勿放入敏感行程或个人信息。单 HTML 约 49 MiB，首次在线加载或下载可能较慢；离线文件需用支持 JavaScript 的浏览器打开。

## 目录

```text
index.html                 页面结构（必须保留 head 中靠前的 UTF-8 声明）
src/main.js                地图、侧栏、住宿、清单、照片与测距交互
src/projection.js          开发、构建与测距共用的坐标投影
src/styles.css             响应式样式和本地字体导入
src/data/                  景点、酒店、照片来源、坐标和资料
src/assets/                原始照片、地图瓦片、路网 JSON、字体
src/generated/             自动生成的 dataset.json 和组合底图，不手改、不提交
scripts/prepare.cjs         校验与汇总资料，生成开发/生产共用数据
scripts/check-build.mjs     验证 dist 只有 HTML，资源已内嵌
tests/app.test.mjs         数据与离线浏览器回归测试
vite.config.js             单文件打包配置
```

### 维护内容

- 景点与早期酒店：`src/data/data.cjs`；详细介绍与实用信息：`portraits.cjs`、`field.cjs`。
- 新增酒店及房型：`bath.cjs`、`tubs.cjs`；早餐：`breakfast.cjs`；照片与来源：`photos.cjs`。
- 餐饮备选与口碑来源：`src/data/food.cjs`，不计入主线停靠点。早餐归入餐厅分类；招牌菜在 `src/data/menus.cjs`。无现成照片的点位使用 `src/data/food-art.cjs` 生成的原创菜品插画，明确标注非实拍。
- 市区离线底图：`src/projection.js` 定义瓦片边界，`scripts/prepare.cjs` 拼接 `src/assets/` 的高德街道瓦片（`appmaptile`，`z=16`、`style=8`、`size=1`、`scale=1`）。扩展瓦片不改变原有路线和图钉的投影原点。
- 补充点位与三日路线汇总：`scripts/prepare.cjs`。原有坐标转换、酒店 ID 和资料校验保留，不应通过数组位置重新编号。
- 本次行程只展示白玉兰、欢朋及指定早餐，由 `scripts/prepare.cjs` 筛选；完整考察资料仍留在源码。住宿页和地图交互在 `src/main.js`。
- 更新图片：放到 `src/assets/`，并修改照片配置；构建时自动内嵌，无需手工 base64。
- 增减点位、住宿或照片时同步修改 `tests/app.test.mjs` 的完整性断言。
- `prepare.cjs` 只生成 `src/generated/`；构建只清理本工程的 `dist/`，不会覆盖旧项目或原手册。

## 验证范围与边界

自动化测试覆盖 Vite 开发入口、1366px 桌面、390px 模拟触屏、三日切换、搜索、照片切换与 Esc 关闭、住宿与餐厅筛选、早餐定位、酒店定位、清单、离线测距错误处理。全部 89 张照片、18 张菜品插画和市区底图均验证可解码，首屏静态资源不应产生 HTTP 请求。截图输出到 `test-results/`。

- 静态浏览完全离线；路网测距依赖公共 OSRM 服务，导航、来源链接需要联网。失败时明确提示，不用直线冒充路网。
- 路网成功响应使用确定性模拟测试；本次未实测 OSRM 在线响应、iOS 真机或文件预览器；部分文件预览器禁用 JavaScript，需用真正的浏览器打开。
- 保留原始图片与字体，不做有损压缩。单文件较大，手机传输与首次解码可能较慢。
- 酒店价格、浴缸房型、圣诞布景、营业和活动时间沿用原有资料与风险提示，不代表实时保证。
- OSM 地图署名和原照片来源保留在页面；Noto 字体许可保留在 `src/assets/fonts/LICENSE`，坐标转换库使用 MIT 许可（`LICENSES/coordtransform.txt`）。照片沿用原项目的私人出游使用范围；公开发布前应确认图片授权。
