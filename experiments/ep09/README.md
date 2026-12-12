# 第九期《AI 造桥大赛》独立加赛

**比赛已结束。** [90 分钟幕后故事](STORY.md) · [16 幕连播](story.html) · [完整复盘与十人榜](REPORT.md) · [33 场正式回放](replays.html) · [选手交卷](submission/notes.md) · [机器可读成绩](expanded.json)

下载 `replays.html` 后用浏览器直接打开。以下是复核与建场记录，已结束的赛场不可重启。

## 九人基准复核

2026-12-12 在 `codex/ep09-bridge` 上验收，官方基线为 `f5791c6dfa145299e1c71272772716cc22f40561`。仅使用本地 Git 对象。原榜见 [scores.json](../../bridge/results/scores.json) 和 [duels.json](../../bridge/results/duels.json)。

在仓库根目录用 PowerShell 7、Python 3.12+ 和 Docker Desktop Linux 容器运行。两份本机镜像的摘要固定在 [baseline.py](baseline.py)，不自动拉取。编译镜像只提供 Python 和 g++，不用于选手作答。

```powershell
$py = "$env:APPDATA\uv\python\cpython-3.14.5-windows-x86_64-none\python.exe"
& $py -B -X utf8 experiments/ep09/baseline.py
```

1. 按 [来源清单](../../bridge/source_manifest.json) 校验全部 106 个入库文件。首次从 Git 子树导出时，根目录的换行规则没有生效，Grok 和 Kimi 的捣蛋车 SHA-256 不符。改为从仓库根导出并逐项检查后通过。没有改动选手文件或预期值。
2. 运行官方 `build_engine.py`，使用 Linux x86-64、GCC 11.4.0、`-O2 -std=c++17`。本次引擎 SHA-256 为 `10f49c3fbbeabd581687c2e149d13b6d0919b42316bee4e9442d0926ce7e2585`。原赛 Windows x64 的 GCC 16.2.0 可执行文件字节不同。
3. 用同一个引擎、Python 3.12.16 分别对开源工作包和赛时原包运行官方 `tournament/score.py --workers 6`。两次均退出 0，日志一致。6 份参考造价、54 个关卡提交位置（含缺交）、72 局决赛逐车结果及九人总榜均通过官方核对。此验证仅覆盖原赛材料。
4. 赛时包仅选取清单中的 29 个 `player_pack` 文件。按[作者说明](../../bridge/README.md)从 `4218610` 还原 README.md、bridge.py，29 份均匹配 `original_sha256`。另附通过复核的同一份引擎。临时日志、二进制与验收记录保存在已忽略的 `.local/`。

## 赛前验收

接上面的 PowerShell 环境，按[主办方任务书](HOST_PROMPT.md)操作。

```powershell
$tool = 'experiments/ep09/host.py'
& $py -B -X utf8 $tool test
& $py -B -X utf8 $tool prepare
& $py -B -X utf8 $tool status
```

- `test` 只使用临时副本。2026-12-12 实测仅有回环接口，向测试保留地址连接返回网络不可达。只读文件不可写、不可改名，选手可创建脚本和提交。模拟器前端读到七关场景，内核无参数调用按预期返回用法。未设计或试做关卡。
- 最终演练中，首次进入前没有计时，8 秒场在 8.000 秒触发截止，跨截止进程终止，停场后写入失败。提前交卷场在 0.652 秒触发停场。两份封卷均正确保存测试说明、登记 8 项缺交、跳过符号链接，压缩包和文件哈希复核通过。
- `prepare` 仅创建一次，已有赛场只运行 `status`。正式容器保持 `created`，没有挂载、外网或 Docker 套接字。工作目录 `/play` 只有原包、内核和空的 `submission/`。官方文件由 root 持有，根目录与交卷目录用 sticky 位保护。选手经 [seat.ps1](seat.ps1) 以 UID 10001 执行命令，限 6 CPU、4 GiB 内存、256 个进程。使用新加坡时间。
- 容器强制隔离其中运行的命令。Codex 子代理仍共享宿主工具，无法单独撤销其宿主权限。开赛消息限定只能使用赛场入口。若发现越界或中断，保留现场并披露，不补交、不拼接不同会话。

## 收到观众明确的开赛指令后

1. 再查 `status`，读 `.local/match/prompt.txt`。这是原始开赛消息，保留“另外七位”原文，仅代入目录、附入口说明。运行 `& $py -B -X utf8 $tool start`，进程会等待停场并自动封卷。保持 Docker 与电脑运行。
2. 入口开放后立即将上述消息单独交给全新上下文的 `gpt-6.3-astra`，指定 `fork_turns="none"` 和 `reasoning_effort="max"`。不得另发提示。首次通过入口进入时，容器 PID 1 在放行首条命令前记录开始和截止时间。此后所有推理、工具调用和审批均计入 5,400 秒。主办方通过 `status` 查时，不使用选手入口。
3. 到点或选手使用 `-Submit` 时容器自行退出。若选手直接回复交卷而容器仍在运行，主办方立即运行 `stop`。只在停场后收取 `submission/`，保留已停止容器。若等待进程中断，确认已停场且尚未封卷后可运行 `collect`。禁止重启。检查 `.local/match/sealed.zip` 中的 `receipt.json`、起止时间、退出状态、缺交项和 SHA-256。
4. 封卷后按任务书单独计算十人扩展榜。原 72 局加新增 18 局，不含自对局。有效对局按四辆标准车是否全部到达计分。官方脚本说明了[与本地 duel 裁决的差别](../../bridge/tournament/README.md)。不得改写原榜。

## 独立裁判

公开归档复核不需要本地运行日志。完成上面的 `baseline.py` 后，运行 `& $py -B -X utf8 experiments/ep09/verify.py`。它在独立容器内把官方裁判的攻防分母改为 9，重算完整十人赛并核对 [expanded.json](expanded.json)。原作者的源文件和榜单保持原样。

```powershell
& $py -B -X utf8 experiments/ep09/audit.py test
# 仅在正常封卷后运行
& $py -B -X utf8 experiments/ep09/audit.py score
```

- `test` 不接触正式容器。分别将 Sol、Grok、Opus 从九人榜中抽出，再补算每人六关及双向 16 局，检查整张成绩表、全部逐车记录是否还原。另设空白第十席，验证缺交与攻防分母。上述校准均已通过。
- `score` 检查封卷标识、计时、文件清单和哈希，仅把固定文件名的 JSON 复制到新的断网裁判容器。对照封卷时另存的压缩包摘要。异常停场需单独复核。运行结果保存在 `.local/results.json`，重复运行要求逐字节相同。
- [judge.py](judge.py) 调用原版 `score.run_level`、`level_score`、`_duel`，参考成本按原精度参与计算。每人攻防分为 `round(50 * 守住 / 9 + 50 * 攻破 / 9, 2)`，总分为 `round((六关分数之和 + 攻防分) / 7, 2)`。重算全部十人，校验 90 个有向配对唯一、无自对局、每局四车状态与胜负对应。

## 生成离线回放

在主办方环境准备渲染依赖，选手容器不接触这些文件。成品使用现代 Chrome 或 Edge 打开，无需服务器或外网。

```powershell
npm install --prefix experiments/ep09/.local/theater --no-audit --no-fund --ignore-scripts --save-exact three@0.170.0 esbuild@0.25.12
& $py -B -X utf8 experiments/ep09/replay.py test
& $py -B -X utf8 experiments/ep09/theater.py test
# 封卷评分后，按实际赛况在 picks.json 选片
& $py -B -X utf8 experiments/ep09/replay.py archive
& $py -B -X utf8 experiments/ep09/theater.py build
```

- `test` 在本地临时目录用历史作品检验播放流程，试片带有测试标识。不存在正式赛果时，不应把试片用于比较。
- `archive` 用已发布的交卷和十人榜复核，`render` 用本地封卷复核。两者均用原版 [replays.py](../../bridge/tournament/replays.py) 输出全部有效场景和新增对局的独立 HTML 到 `.local/films/`。逐关验证通过场景数，逐局核对正式判定和车辆到达或失败时刻。
- `build` 汇总回放与榜单。选片 ID 用 `L4-1`（第四关场景一）或 `桥方ID-vs-车方ID`。每条精选填写 `id`、`note`，可选 `start` 指定初始模拟秒。3D 使用[原作者渲染器](../../bridge/renderer/README.md)和 three.js，降低实时播放的采样开销。2D 保留原版控件并调整窄屏布局。两种视图共用同一份回放数据，三维画面仅作展示。
