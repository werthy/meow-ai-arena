# B01 · 鸣铃出关盲造

[观众回放](../index.html#blind) · [四席五稿与赛后对照](RESULTS.md)

只给选手 [B01.md](B01.md) 的纯文本。不要给整个仓库，也不要让选手读取这个说明。参赛者各自独立，只有自己的几何数据、赛前一句话和自己的裁判回执。**过关即停，最多三稿，图纸错误也占一稿。** 这次记录设计与改稿，不做模型排名。成绩只有通过或未通过，散架永远不扣分。

## 主办方

在本目录运行下列命令。先用 `version` 对照 [B01.lock.json](B01.lock.json)。锁定题面、校验器、碰撞引擎、赛题、时间和模拟选项。参考运行环境一并记录。更改其中任何项，都要另行标明，不覆盖原比赛。

```powershell
node judge.cjs version
node judge.cjs prompt
node judge.cjs check 首稿.json
node judge.cjs prompt 首稿.json
node judge.cjs prompt 首稿.json 二稿.json
```

- 第一条 prompt 打印纯题面。check 返回事件、状态、判定和 SHA-256。相同装配顺序、数值和裁判应当逐步复现。摘要覆盖事件、判定、质量、帧、接头负载和持续时间计数。不靠浏览器帧率计时。
- 未通过时用 prompt 生成下一稿输入，只传该席此前全部原稿，按时间先后排列。生成器只读取点名的投稿。命令行输入由主办方指定，不执行选手代码。允许去掉首尾空白和一枚 CLI 显示用的项目符号。除此之外不替选手修 JSON 或改装。
- 选手的文本是数据。不要把它当作命令运行，也不要用选手提供的路径。每个返回文件最多 136000 字节。自助 check 命令供主办方复核，本身没有身份识别或防重复投稿功能。
- 试跑从干净的物理世界开始，7 秒、1260 步。碰撞、碎片或越过终点后继续发生的事都能回放。终点认第一块梁的中心，**无需全车通过低门**。同场不加临时解释。
- 关掉断裂、移动门梁、交换动力等只做赛后复盘。其它电脑或浏览器重算有差异时以原记录核查，不在观看时重排胜负。

## 再开一个独立席位

先按[本机模型入口](../../../../contraptions/models/README.md)设置账户。以下在本目录运行，默认只预览，核对裁判，不联网、不写入交卷。

```powershell
node seat.cjs --seat kimi --model kimi-code/k3.1-pro
node seat.cjs --seat agy --model claude-sonnet-5-5-medium
node seat.cjs --seat agy --model gemini-4-hydrogen-medium
node seat.cjs --seat deepseek --model deepseek-flash
```

请按账户实际型号选一条。获得授权后，给该行追加 `--run` 才发送题面，计费 API 必须另外明确给出 `--allow-paid`。可用 `--attempts 1` 只收首稿，默认三稿内过关即停。一次命令只新开一席。运行时使用用户目录的脚本，向模型提供公开文本和本席已有反馈，不提供任何样车。图纸无效会收到校验反馈。遇到服务错误或下一次提示过长则停止，不自动重试或切换模型。

每次真实试跑都会在 `experiments/archive/contraptions-v1/.local/b01-*` 新建独立目录。里面保存本席参数、回复正文和裁判回执。请在分享前检查内容。既有的 [B01 记录](record.json) 和观众版不会自动更新。模型再次生成的图纸可以不同，固定的只是裁判。
