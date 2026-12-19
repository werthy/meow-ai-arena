## 本机工具

当前目录就是你的独立试车包。可读引擎源码，可在这里写任意分析、寻路、画图、调参或搜索程序。只在本目录内工作。请保持包内原文件和 runs/ 流水不变。模拟必须通过 sim.cjs 的 trial 逐次运行，每次都是一次真实试车，首个满分自动锁定，禁止其他方式预跑或自建等价物理副本。不得篡改裁判、状态或驱动指令。没有样车，也不借用别人的作品。

命令行可执行 `node sim.cjs timber draft.json`。不带文件可查看剩余状态。推荐直接在你自己创建的 Node.js 脚本中使用下列接口。任务 ID 按上面顺序是 timber、bell、mill。

```js
const sim = require('./sim.cjs');
const task = 'timber';
// 以下在 async 函数内使用，entry 是你自己的单稿对象
sim.parse(task, entry);  // 免费预检，违规会抛出异常
const {record, run, state} = await sim.trial(task, entry);
console.log(record.error || record.score, state);
```

- 禁止并发试跑。sim.history(task) 返回本题已有流水，sim.status(task) 返回 valid、errors、won、closed。到 closed 请立即结束本题。无须另交稿，所有有效试跑自动留存。
- 成功运行时 run 含全部逐帧数据，可自由分析。run.frames 为每帧每物体的 [x,y,z,qx,qy,qz,qw]，下标起点为 tick*run.stride+7*shape.id，run.shapes 含物体名，run.meters[tick] 是仪表。回放 tick 每秒 60 次。run.result 和 run.events 中的 step 为每秒 180 步。record.data.trace 按秒列出 [秒,x,y,z,水平速度,up,point,运木时三根木头各自到主梁的水平距离]。校验或运行报错时仅返回 record.error。
- 请让每个新策略的 plan 简短说明打算怎么做，方便观众看懂改造理由。
