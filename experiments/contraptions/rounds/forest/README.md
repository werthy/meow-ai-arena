# 松湾城 · 北坡伐运

[勘察林场与试车](index.html) · [五道验收](../../challenges/forest/RULES.md) · [选手上手](START.md) · [装配与驾驶](WORKSHOP.md) · [赛前摘要](SEAL.json) · [公开实验与对照](FINDINGS.md)

同一份投稿从林场起步，采伐一棵标记树，把落地原木托离地面，沿山路运到东港，卸入系泊的驳船，再把整车开回当场的出发地。预算 100 币，每场 120 秒。锯条花 8 币，贴根切满一秒。也可以靠撞击断根。只有标记树有这两种采伐响应。船身固定，原木不吸附，掉落后仍是同一件物体。

## 发放与观看

以下命令均在 `experiments/contraptions` 运行。主办方打包使用 Node.js 24 和 Python 3 标准库。选手只用 Node.js 24，或用支持 WebGL 2、WebAssembly 的浏览器打开离线试车台。无需 npm 和网络。

```sh
node pack.cjs --forest
node rounds/forest/host.cjs status
```

| 产物 | 交给谁 | 用法 |
| --- | --- | --- |
| `.local/dist/forest-kit-38324a30f4c5.zip` | 所有选手 | 原样解压。先读 START.md，再用 sim.cjs 或 try.html 试车 |
| 同名文件夹 | 主办方核对 | 核对包内 SHA256SUMS。复用目录时如检测到改动会停止，选手自己的脚本请另存 |
| `.local/dist/forest.html` | 主办方与观众 | 含校准图纸。打开「选看片段」，可在同一秒换车 |
| [SEAL.json](SEAL.json) | 所有人 | 公布工程包清单、裁判和加盐工况的三个独立 SHA-256 摘要 |
| `.local/forest/match/` | 主办方 | 保管秘密参数、锁定投稿与正式成绩，不进 Git，不随包分发 |

建议参赛者面对独立的空工作目录，目录里只有解压后的工程包，另给可写的工作区。仓库里包含主办方的完整解法，本机工作区还有封存文件，不能给盲造选手挂载整个仓库。摘要用于事后验证内容没有更换，无法代替目录和账号隔离。

试车次数不限。三类复检的变化轴、范围和排序规则都在题面里。选手可编写任意本机搜索程序，自己生成开局和留出验证场。最终只接收一个 JSON。正式裁判用同版源码重建世界、重新计价，每场重新编译驾驶程序。选手写的辅助程序不随投稿运行。

## 复检流程

本场已执行一次 `node rounds/forest/host.cjs seal`。它在本机单独保留随机盐和三组参数，拒绝重抽。不要删除本机的 `.local/forest/match/private.json`。仅凭公开摘要无法恢复抽签。固定练习和主办方对照用过的完整场地不会成为本场隐藏开局。

收齐各席的最终 JSON 后，一次锁定全体。下列席名和输入路径仅示范命令格式。

```sh
node rounds/forest/host.cjs lock A=.local/entries/a.json B=.local/entries/b.json
```

每席投稿重新校验和规范化。锁图返回每份投稿的 SHA-256 以及全体的 `lock` 摘要。向参赛者公布这份回执。已锁定的本机记录不会被后续同名投稿覆盖。正式评审用回执中的 64 位十六进制值替换下方的 `LOCK_SHA256`。

```sh
node rounds/forest/host.cjs grade LOCK_SHA256
node rounds/forest/host.cjs verify LOCK_SHA256
node rounds/forest/host.cjs verify LOCK_SHA256 result.json
```

`grade` 先验封题与锁图，再用同一份投稿依次跑标准、起步、取货、综合四场。成绩先比较最差工序分，再比较完成趟数、总工序分、低报价和最后得分的总物理步。全零并列。脚本运行错误计当场零分，环境故障会中止并报告。全部跑完才在本机写 `result.json`，其中含正式工况、盐、规范化投稿和完整分数。公开时须注意该文件含全部选手图纸。复算只需要相同版本的裁判源码、公开赛前摘要、锁图回执和结果文件，无需主办方私有目录。

## 验证

```sh
node --test tests/forest.test.cjs tests/forest-kit.test.cjs tests/forest-host.test.cjs
node tests/forest-browser.cjs
```

第二条为可选的 Playwright 和 Chromium 断网验收，环境变量 `ISLANDS_BROWSER` 可指向本机 Chrome。裁判测试新建临时比赛，验证规则、篡改拒绝和独立复算，完全不使用正式封存文件。
