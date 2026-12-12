# EP14 · Astra 6.3 本地盲测

[第一阶段记录](phase1.md) · [第二阶段逐项核对](phase2.md) · [独立调度源码与三方复测](clean/README.md)

基于官方提交 `f5791c6`。每轮单独启动全新上下文的 `gpt-6.3-astra`，思考档 `xhigh`。第一轮限时 60 分钟，第二轮限时 75 分钟。允许提前交卷。第二轮照发原赛八份匿名作品，补充说明本次没有自己的作品。不补其他选手对新作品的评审，不折算正式总榜。

## 主办方操作

在仓库根目录使用 PowerShell 7、Python 3.12+ 和 Docker Desktop 的 Linux 容器。以下命令用本机已有的 uv Python，其他机器可以替换解释器路径。

```powershell
$py = "$env:APPDATA\uv\python\cpython-3.14.5-windows-x86_64-none\python.exe"
$hostTool = 'experiments/ep14/host.py'
docker pull public.ecr.aws/docker/library/python@sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016
& $py -B -X utf8 $hostTool test
& $py -B -X utf8 $hostTool prepare 1
& $py -B -X utf8 $hostTool status 1
```

- `test` 用自动清理的临时容器验证两轮示例、选手入口、权限、到点和提前停场、封卷。
- `prepare 1` 只执行一次。主办方工具调用官方打包函数，生成全新的目录，不修改官方 `workspace/_pack`。本地文件在 `.local/1/`，不会提交。已建场时直接运行 `status 1`。
- 赛前先读好 `.local/1/prompt.txt`，准备好下方的选手入口说明。收到开赛指令后运行 `& $py -B -X utf8 $hostTool start 1`，立即发题。计时从容器内时钟启动算起，发题及工具审批耗时也计入。不要在比赛期间暂停电脑或退出 Docker Desktop。
- 选手提前交卷或到点后运行 `& $py -B -X utf8 $hostTool seal 1`。提前交卷会立即停止该轮容器。到点时计时进程自行退出，容器停止后才收集文件。不要重启已停场容器。若异常退出，核对回执，单独记录中断。
- `sealed.zip` 只收交卷文件、时钟和含 SHA-256 的 `receipt.json`。未交文件、跳过的链接等单列。保留已停止容器作为原始快照。第二轮将参数和目录编号换成 `2`，独立建场。两轮交卷后再用官方材料复核。
- 第一轮封卷后运行 `& $py -B -X utf8 experiments/ep14/audit_sealed.py`。先核对封卷哈希和清单，再用独立断网容器运行官方 `tournament/audit.py`，只带公开冒烟场景和本轮交卷。该检查验证作品与申报是否成立，不涉及隐藏性能或盲评。封卷总哈希应与收卷时另存的值比对。
- 本地封卷与 Git 分开保存。后续归档时单独审查参赛成果，保留原始哈希，不提交运行目录或凭据。

## 第二轮复核

第二轮完成建场后即可用原赛 Astra 的公开交卷校准流程。只在本轮封卷后执行第二条命令。

```powershell
& $py -B -X utf8 experiments/ep14/audit_stage2.py --baseline
& $py -B -X utf8 experiments/ep14/audit_stage2.py
```

独立的审核容器从本地封卷和公开材料重建目录，运行原赛 `check2.py`、逐条场景对照、代码相似度计算及 120 个隐藏场景。校准要求 6.2 的全部性能汇总数字和六项需求判定与 `results/结算.json` 一致。结果保存在 `.local/2/baseline.json` 和 `.local/2/audit.json`。

按选手包的自动认定规则，场景复现且位置在补丁范围前后 3 行内，或场景只对应一项且指对文件，才自动匹配。单份超过 10 条或匹配有歧义时留待复核。每个问题只记一次，作品 2 按原赛规则不计分。原赛还使用了事后盲评，所以自动匹配数不能直接当作正式找雷分。未复现的报告需另行对照作者清单。性能比较优先使用原始平均等待和六项判定，不假设独立性评委给分。

## 独立调度补充实验

第二阶段中断时未写入新的调度程序。[本轮记录](phase2.md)保留原始结果。实验编号 3 单独使用剩余的 4,016 秒，只做[调度编程](clean_task.md)，并非原赛第三轮。以第二轮初始包为来源，给全新会话提供八份交接说明、示例、接口、模拟器和公开测试，不提供参赛者源码、报告或答案。建场、开赛、查询、封卷沿用上方命令，编号改为 3。选手入口同样使用 `-Stage 3`。

补充实验封卷后运行 `& $py -B -X utf8 experiments/ep14/audit_stage2.py --clean-only`。复核结果保存在 `.local/3/audit.json`。只计算静态检查、冒烟、隐藏性能和代码相似度，不给补充实验计算找雷分。

## 选手入口

以 `fork_turns="none"` 新建选手，原样转发本轮提示词，并附以下操作说明。将阶段号换成当前轮次。

> 当前目录指容器内的 /play。所有文件操作和命令只能通过以下入口执行。仅用 PowerShell 单引号 here-string 传入 Linux sh 脚本，命令间文件保留，每次从 /play 开始。容器提供 python 和标准库。禁止直接使用宿主文件、其他命令入口、网络工具、其他 AI 或子代理。无需 Git 操作。按官方提示交卷，向主办方报告完成。
>
> ```powershell
> .\experiments\ep14\seat.ps1 -Stage 1 -Script @'
> python clock.py
> cat README.md
> '@
> ```

容器没有网络或主机挂载，选手进程以 UID 10001 运行，限制为 6 个 CPU、4 GiB 内存、256 个进程。只读材料和时钟归主办方所有。Docker 隔离覆盖入口内的命令，Codex 子代理本身仍有共享宿主工具。主办方要核查工具使用情况，发生越界需单独披露。
