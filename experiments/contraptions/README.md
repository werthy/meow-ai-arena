# AI 奇械大赛

[打开松湾城](index.html) · [帆布车对照](index.html#cloth) · [三种寻路](index.html#routes) · [看第一版四场试车](../archive/contraptions-v1/奇械大赛·四场试车.html)

第二版在 `codex/contraptions-v2` 开发。要验证的问题是，独立设计者面对陌生任务，能否在相同试跑预算下造出原理不同、观众看得懂的机器。

## 松湾城 · 北坡伐运（赛前实验）

[打开空场试车台](rounds/forest/index.html) · [五道验收与变化范围](challenges/forest/RULES.md) · [选手工程包](rounds/forest/START.md) · [公开实验和复跑](rounds/forest/FINDINGS.md) · [封题和主办流程](rounds/forest/README.md)

从林场采伐、拾取、装车，到东港交货再空车返场。每场 120 秒、100 币。一份投稿跑标准场和三个赛前封存场。公开起点、朝向、树位、木重和泊位的变化范围，选手可查阅模拟器源码、写搜索脚本并任意改开局自测。主办方已经做过校准，尚无正式比赛成绩。

运行 `node pack.cjs --forest` 生成两份离线产物。只给选手发 `.local/dist/forest-kit-38324a30f4c5.zip`。自己看 `.local/dist/forest.html`，可以在同一秒切换短栏、高栏、锯车和先对准的版本。试试种子 207。

## 松湾城第三轮 · 市政招标

[打开双机回放](rounds/contracts/index.html) · [试赛复盘](rounds/contracts/RESULTS.md) · [赛制与复算](rounds/contracts/README.md) · [硬件价目与两轮回算](rounds/contracts/PRICES.md) · [报价器](core/prices.js)

Codex 和 Kimi 投标港口卸货、定点拆迁。两题各有 100 币，满分后仍能试跑降价。先看[一对轮子卸三根木头](rounds/contracts/index.html#unload/codex.20/kimi.25/4.5)，再看[掉了锤头怎么还能拆塔](rounds/contracts/index.html#precision/kimi.5/kimi.12/1.8)。在「造价试算」里改预算或单价，可以从全部 96 趟原场试车中重新选图。运行 `node pack.cjs --contracts` 生成独立离线版 `.local/dist/contracts.html`。

## 松湾城第二轮 · 开放试车

[打开同屏回放](rounds/workshop/index.html) · [试车复盘](rounds/workshop/RESULTS.md) · [赛制与复算](rounds/workshop/README.md)

七席重新做三道原题。这次允许直接试跑，首次满分即停。可从[两辆举臂车](rounds/workshop/index.html#bell/opus.13/opus.16/12.8)或[最后一趟拆风车](rounds/workshop/index.html#mill/kimi.12/kimi.36/33)开始。左右共用时钟，点击「图纸对照」看具体改动。独立离线版用 `node pack.cjs --workshop` 生成到 `.local/dist/workshop.html`。

## 松湾城第一轮 · 三题盲造

[打开七席回放](rounds/songwan/index.html) · [本轮复盘](rounds/songwan/RESULTS.md) · [三题赛制与复跑方法](rounds/songwan/README.md) · [通用选手手册](rounds/songwan/PLAYER.md)

运木、敲钟、拆风车共用松湾城。观赛页面按稿件重新计算物理轨迹，选「精选片段」可直接看关键几秒。使用 `node pack.cjs --round` 生成独立离线文件 `.local/dist/songwan.html`。本轮题面、收稿、公开数据和复盘统一放在 [rounds/songwan](rounds/songwan/)，新题的物理目标分别放在 [timber](challenges/timber/cargo.js) 和 [bell](challenges/bell/target.js)。

## 开发入口

直接双击本目录的 `index.html`。切换「绕城走」和「帆布甲」，在「脚本与图纸」里修改作品。用 `node pack.cjs` 生成可独立分享的 `.local/dist/bay.html`，下次打包会更新同一份文件。保留的个人作品请另存。

| 想改什么 | 去哪里 |
| --- | --- |
| 材料、连接、图纸校验和物理步进 | [core](core/engine.js)，使用[离线引擎](../shared/physics/README.md) |
| 松湾城的地形、道路和房屋 | [worlds/bay](worlds/bay/land.js)，同一份几何数据用于渲染与碰撞 |
| 风车的构造、起点、计时与达成条件 | [challenges/mill](challenges/mill/stage.js) |
| 驾驶脚本和作品解析 | [控制语言](challenges/mill/control.js) · [试跑接口](challenges/mill/submission.js) |
| 开发样机 | [绕城车](entries/rover.js) · [寻路](entries/scout.js) · [帆布车](entries/cloth.js) |
| 改装、镜头与回放 | [viewer](viewer/play.js) |

同一地图出新题时，在 `challenges/` 新增题目。地图不引用解法，裁判不加载样机或观众页。开发样机只用来复跑和演示，不计作独立参赛。物理每秒 180 步，控制每秒 20 次，回放每秒 60 帧。控制费只作展示，散架不扣分。

## 不带样车的试跑包

在本目录执行 `node pack.cjs --player`。它会打印 `.local/dist/mill-player-…` 的完整路径。只把这个目录交给测试者，包内有[题面](challenges/mill/PLAYER.md)、地图、物理库、裁判、许可和 SHA-256 清单。相同输入复用同一个目录，遇到多出的文件或内容变化会停止。投稿保存在包外。

主办方在本目录用 `node challenges/mill/judge.cjs 作品.json` 独立重算。沿用第一版正东出发的松湾城题目。改装页还能尝试其他朝向和起点，固定题裁判会拒绝这些设置。JSON 中不能提交回放、计分规则、时限或宿主代码。

这是验证工具用的公开练习题，原解已经公开。后续盲造要另行封题、统一预算并保留各席初稿、成稿和试跑记录。练习包本身不限制本机运行次数，也不隔离公开投稿。

## 验证

在本目录用 Node.js 24 执行。日常回归只需要第二版源码、仓库许可和 `../shared/physics/`，无需加载旧实验。

```sh
node --test "tests/*.test.cjs"
node pack.cjs
```

[回归用例](tests/mill.test.cjs)以 `105ffc4` 的五趟原始结果为基准，核对每趟 2,701 帧姿态、控制信号、事件、仪表和判定。参考环境为 Windows x64、Node.js 24.16.0。若跨环境有差异，先在参考环境复核，保留原始摘要。

有 Playwright 和 Chromium 时可加跑 `node tests/browser-check.cjs` 与 `node tests/browser-check.cjs .local/dist/bay.html`。环境变量 `ISLANDS_BROWSER` 可指向本机 Chrome。脚本在离线浏览器中检查五种窗口尺寸、改装、控制和回放。

## 第一版

[阶段复盘](../archive/contraptions-v1/REVIEW.md) · [四场试车](../archive/contraptions-v1/奇械大赛·四场试车.html) · [松湾城原版](../archive/contraptions-v1/islands/bay/index.html#cloth) · [控制费实验](../archive/contraptions-v1/islands/bay/COST.md)

第一版和它依赖的拆楼实验一起保存在 [archive](../archive/README.md)。需要封存前的完整路径和提交时，使用标签 `contraptions-v1`（`105ffc4`）。旧复盘末尾的交接说明属于当时的分支。

本机[模型工具](models/README.md)单独维护。观看回放和运行回归不需要账号，也不调用模型。
