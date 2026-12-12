# 第九期《AI 造桥大赛》独立加赛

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
