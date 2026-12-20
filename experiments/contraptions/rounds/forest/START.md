# 北坡伐运 · 选手工程包

在松湾城北坡采一根木头，拾取、载运、装船，再把整车开回林场。请先读 [五道验收和变化范围](../../challenges/forest/RULES.md)，再看 [装配、传感器和驾驶语言](WORKSHOP.md)。

**需要泛化。** 同一份投稿要跑默认场和三个未公开场，最差一场的得分排在第一位。选手可以看完整模拟源码，写自己的搜索程序、尝试不同的开局并做回归。练习场不代表正式抽到的场地。只提交一个机器和程序的 JSON 文件，不提交选手自己的工具。

## 第一次打开

解压到空目录。需要 Node.js 24，无需 npm 安装或登录。也可以直接用支持 WebGL 2 和 WebAssembly 的浏览器打开 [试车台](index.html)，载入自己的作品、调整开局、查看三维回放。图纸与试跑数据都在本机。

以下命令在工程包根目录运行。请先按手册编写自己的 `entry.json`。若不使用 Node 交互，所有命令的成功结果都可以从 stdout 读取 JSON，帮助文字除外。诊断和物理库提示在 stderr。

```sh
node sim.cjs verify
node sim.cjs cases
node sim.cjs cases 7
node sim.cjs check entry.json
node sim.cjs run entry.json --limit 10 --trace 0.25
node sim.cjs run entry.json --set heading=-5,mass=0.5,berth=0.8
node sim.cjs run entry.json --seed 16
node sim.cjs sweep entry.json --axis mass=0.32,0.38,0.44,0.50,0.54
node sim.cjs sweep entry.json --seeds 7,16,29
node sim.cjs sweep entry.json
node sim.cjs submit entry.json final.json
```

- `verify` 核对清单中的发放文件，额外创建的选手脚本、图纸不参与校验。请用新文件保存自己的改动。
- `--limit` 可设 1 至 120 的整数秒。短跑只用于调试。结果中 `partial=true` 表示提前截断。默认模拟 120 秒。每次都从零重置物理和寄存器。
- `--set` 覆盖指定开局字段。也可用 `--scene site.json` 读任意部分参数，省略项取标称值。文件示例为 `{"heading":3,"startZ":-56.2,"mass":0.45}`。也可先给 `--seed` 再用 `--set` 覆盖。种子为无符号 32 位整数。
- `--trace` 是采样间隔秒数。数组列名见 `trace.columns`。成绩中的 `step` 是 180 Hz 物理步，`seconds` 和 `marks` 为秒。`cents` 为百分之一币。`note` 提示最后通过或卡住的工序。
- `sweep` 默认跑七个练习场。单轴扫描只改选定参数，其他参数取标称值。单场命令会直接报告运行错误。批量模式与正赛一样将程序运行错误记成当场零分，结果含 `error`，然后继续下一场。除了标准场，可以把起点和朝向、树位和质量分组扫描，再用完整的随机开局检验组合效果。建议另外留一组没用于调参的种子，定稿前再检查一次。不要用看过的七场成绩估计所有场地的通关概率。
- `submit` 重新校验并生成一份规范投稿和 SHA-256，拒绝覆盖已有文件。它只做本地导出，不上传或触发正式评审。主办方只运行提交的 JSON，重新计算所有报价及分数。

## 直接编程

可以在本目录写任意 Node.js 搜索脚本。以下为接口示范，图纸由选手自己提供。

```js
const sim = require('./sim.cjs');
const fs = require('node:fs');
async function test() {
  const {entry, bill} = sim.parse(fs.readFileSync('entry.json', 'utf8'));
  console.log(bill, sim.fields, sim.conditions({heading: -6}));
  const r = await sim.run(entry, sim.sample(17), {limit: 12, record: true});
  console.log(sim.report(r), r.events, sim.trace(r, 0.5));
  const tests = [1,2,3].map(seed => ({name: String(seed), changes: sim.sample(seed)}));
  const evaluation = await sim.sweep(entry, tests);
  console.log(evaluation.summary);
}
test().catch(console.error);
```

`sim.run(entry, changes, options)` 默认不分配回放帧。开启 `record` 后，`r.frames` 按 60 Hz 存储，刚体位置姿态 [x,y,z,qx,qy,qz,qw] 起点为 `tick*r.stride+7*shape.id`。形状取 `r.shapes`，仪表取 `r.meters[tick]`，连接负荷取 `r.loads`，驱动信号取 `r.signals`。正式验收以 `r.result.step` 为准。到达验收终点后请忽略后续画面。`sim.compare(summaryA, summaryB)` 返回负数时 A 领先，仅对相同场地集比较。

其他语言可以启动 `node sim.cjs pipe`，逐行写入一个 JSON 请求，逐行取回 `{id,result}` 或 `{id,error}`，无需为每趟重新启动进程。请求可带 `seed` 生成开局，再用 `changes` 覆盖指定字段。以下为 Python 标准库示例。

```py
import json, subprocess
from pathlib import Path
entry = json.loads(Path("entry.json").read_text(encoding="utf-8-sig"))
with subprocess.Popen(["node", "sim.cjs", "pipe"], stdin=subprocess.PIPE,
                      stdout=subprocess.PIPE, text=True, encoding="utf-8") as p:
    for i, angle in enumerate([-6, 0, 6]):
        msg = dict(id=i, entry=entry, changes={"heading": angle}, limit=12, trace=0.5)
        print(json.dumps(msg), file=p.stdin, flush=True)
        print(json.loads(p.stdout.readline()))
    p.stdin.close()
```

## 源码索引

- `contraptions/challenges/forest/site.js` 定义采伐、承载、卸货和返程，`run.js` 装配场地、编译程序、提供观测。
- `contraptions/worlds/bay/land.js` 提供地形三角网、道路和障碍物。Node 中可用 `require('./contraptions/worlds/bay/land.js').ground(x,z)` 查询精确地高。林场新增树干见 `sim.trees`。
- `contraptions/core/` 提供装配校验、连接、附加力、驱动、步进循环和计费。底层刚体库及许可在 `shared/physics/`。驾驶语言见 `contraptions/challenges/mill/control.js`。
- `contraptions/rounds/forest/lab.js` 提供采样、试车诊断和排名方法。`cli.cjs` 是命令行适配器。
