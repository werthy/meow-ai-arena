# 松湾城 · 市政招标试赛

[打开双机回放](index.html) · [正式结果与赛后对照](RESULTS.md)

两家独立设计团队分别投标港口卸货和定点拆迁。公用[计价表](PRICES.md)、[题面](tasks.json)、[裁判](judge.js)和东港起点。每题 100 币、45 秒，物理 180 Hz，控制 20 Hz。旧题成绩不变。允许飞行、抛射和拆分，退出港口时需要车体完整。

## 评标

每题分别评标，先比得分，再比整车造价，最后比首次达到该分数的物理步。零分并列。同席始终保留成绩最好的一份，完全相同时保留较早一份。满分后仍可试车降价。报价超限、几何错误和脚本报错只占退稿额度。

- [港口卸货](../../challenges/unload/dock.js)要把三根离地装载的木头越过挡坎送进料场，按同时停稳根数得 0 至 3 分。主梁过线后车辆完整退回，三根在区内同时停稳，连续一秒才有第 4 分。整根投影留 5 厘米接触容差，归位检查包含车轮和所有梁。计分截止于第一次完整验收或 45 秒。
- [定点拆迁](../../challenges/precision/square.js)要触碰旧风车，让红顶机房在塔心半径 6 米内低速落稳 3 秒，得 1 分，在此基础上每保护一座货柜加 1 分。计损从起跑到第一次验收，波及货柜后即使扶正也不能恢复得分。使用原有风车的同一构造函数。
- 两题的训练场公开。各另选一个变体在锁图后复检，只测试正赛代表作，不供调参，不改正赛成绩。预先公布变化范围。两题密封参数与随机盐按一行 UTF-8 JSON 加 LF 存储，开赛前 SHA-256 为 `95803735cbc1444426cbbfe09961b0875c20e26bbcf1ea64697d8a8bd5992045`。

在 `experiments/contraptions` 运行 `node --test tests/contracts.test.cjs tests/prices.test.cjs`，用主办方独立夹具验证挡坎、卸货、整车退出、误伤和报价。夹具不提供给参赛者。

## 试车台

Codex 每题启用一个无历史子选手，Kimi Code 使用本机订阅的 `kimi-code/k3.1-pro`。两方都通过[同一工具](TOOL.md)逐题从零设计，每题 8 次操作，每次最多 6 稿，上限 24 趟有效模拟、16 份退稿。另有 2 次整批无效的纠错、2 次按需查阅源码的机会。没有统一的现实时间限时。允许随时锁定已有有效稿。

不向选手提供主办方样机、封题和往届图纸。两方可按文件和行号查阅同一份引擎、地图、装配和裁判源码，按需测量、引用旧稿和批量扫描，都不开放直接执行任意搜索代码的比赛接口。Codex 本机席靠指令遵守范围，有对话记忆。Kimi 每次在独立临时目录通过无工具 CLI 作答，提示内附本席备忘、履历及关键遥测，长度最多 12000 字符。这个试赛观察解题方式，不能据此对模型排名。

`node rounds/contracts/seat.cjs unload` 读取本机席当前题面，用 UTF-8 标准输入加 `--post` 提交一批。拆迁题号为 `precision`。只有主办方明确加 `--kimi` 会调用外部服务。请求、原始回复和试车流水仅留在 `.local/contracts`。用 `node rounds/contracts/kit.cjs` 在该目录下生成独立复算包，Node 入口为包中的 `contraptions/rounds/contracts/judge.js`，调用 `await run(task, proposal)`。比赛使用同一套源码，独立包用于复核。

旧题仅增加风车构造函数的导出。旧公开成绩可直接复算。若要逐字节核对第二轮赛前发放的本机专用包，请用第二轮归档提交 `09ffb91`。

## 观赛和检查

点击「试车簿」将任意有效稿放入 A 或 B，或让同一台机器同时挑战原场与复检。两边共用时间轴，按空格播放或暂停，方向键逐帧，Shift 加方向键跨一秒。拖动画面可以同时转动两台相机。「造价试算」按改过的价格从各自的试车记录重选，不改变正式成绩。

直接打开 `index.html` 即可。用 `node pack.cjs --contracts` 生成 `.local/dist/contracts.html`。有 Playwright 和 Chrome 时可用 `node tests/contracts-browser.cjs .local/dist/contracts.html --all` 在断网模式检查全部精选片段和九种窗口尺寸，环境变量 `ISLANDS_BROWSER` 可指定浏览器路径。

## 复算本轮

以下命令在 `experiments/contraptions` 用 Node.js 24 离线运行。不需要参赛账号或私有流水。[公开档案](records.js)含所有有效图纸、报价、得分、事件摘要指纹、调用次数、退稿占用的稿号和解封参数。稿号包含退稿，趟数只数有效试车。同一席的两题独立编号。

```sh
node rounds/contracts/ledger.cjs --verify
node rounds/contracts/inspect.cjs precision kimi 5
node rounds/contracts/inspect.cjs --unloaded
node rounds/contracts/review.cjs --factors
node rounds/contracts/review.cjs --weights
node rounds/contracts/review.cjs --sliders
```

- `--verify` 核对赛前印记、复算包和旧赛材料表，逐趟重放 96 份图纸和 4 次复检。可再给席号或题号筛选。物理结果与计分前的事件一起计算指纹。原始输入留在主办机，只有本机可用 `--export` 从头核对题面与收稿流水并重新出版。
- `inspect.cjs` 额外记录接触对象，验证观测不改变事件指纹。`--unloaded` 对全部卸货试跑统计连续一秒同时停稳、且完全离开自制件的原木数。
- `--factors` 对各定稿分别只改一个复检参数。`--weights` 保留 Kimi 第 5 稿拆迁车的底盘和程序，拆装前锤、配重，补跑缺的一种组合。`--sliders` 在临时引擎副本中把伸缩轨改为沿局部正 x 伸展。这三项均为赛后实验。

### 手册勘误

旧手册写了伸缩轨沿局部 x 伸缩。实际轴向由两梁的公共接触面决定，从 a 指向 b。推板装在甲板上方时会升起来。两席收到的原文和比赛引擎均保留，赛后更新了试车台发放的手册，补充了行程数据类型和接头编号示例。

```sh
node rounds/contracts/kit.cjs --brief unload --original
node rounds/contracts/kit.cjs --brief unload
```
