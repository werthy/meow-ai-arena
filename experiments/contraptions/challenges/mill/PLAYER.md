# 松湾城练习题 · 推倒旧风车

从高山牧场正东出发。45 秒内，让机器的任一部分碰过广场风车，并让红顶机房中心降至原高度一半或以下，连续保持半秒。先看是否达成，再比较达成时间。散架不扣分。控制费仅供参考。

用 Node.js 24 在拿到的练习包根目录运行。把作品保存在包外，只提交自己的 UTF-8 JSON 文件。无需安装依赖、联网或登录。

```sh
node contraptions/challenges/mill/judge.cjs ../entry.json
```

每次重新模拟。标准输出为 JSON，初始化提示可能写入标准错误。合法但未完成时 `result.ok` 为假，`result.step` 为空。完成秒数为 `result.step / rate`。另有进城步 `entered`、首次触碰步 `touch`、主梁最近距离 `nearest`、事件 `events` 和控制费 `controlCost`。无效输入以非零状态退出。

## 作品

整个文件上限 120,000 字节。顶层包含 `design` 和 `script`。可选 `route` 是最多 40 个中间点的数组，每点为 `[x,z]`，终点自动追加。可省略 `from` 和 `heading`，若填写只能是 `"pasture"` 与 `0`。

坐标按东、上、南排列。地图横向 −112 至 112，纵向 −88 至 88。起点为 [−76, −8]，目标为 [16, 0]。可以用 Node 读取 `require('./contraptions/worlds/bay/land.js')` 的地表函数 `ground(x,z)` 和障碍列表 `blocks`。道路只影响外观。

### 图纸 design

- `name` 为 1 至 18 字的作品名。必填数组有 `parts`、`links`、`axles`，另可填 `fans`。图纸序列化后不超过 32,000 字符。
- `parts` 为 1 至 24 块梁，第一块是主梁。每块要有唯一的 `id`、中心坐标 `at`、三轴尺寸 `size` 和材料 `material`。中心相对起点地面，每边至少 0.14，整体在装配区 x [−4, 2.8]、y [0, 5.5]、z [−1.75, 1.75] 内。材料可选 pine、beech、iron、cork、rubber、wax。
- `links` 最多 42 个。所有梁须相连，不能重叠。基础栓接填 `kind` 为 `bolt`、两块梁名 `a` 和 `b`、共同接触面上的坐标 `p`。关节、绳索、弹簧等细则见随包代码 `contraptions/core/kit.js` 和 `blueprint.js`。
- `axles` 最多 6 对。每对填梁名 `on`、轴心 `at` 为梁内的 [x,y]、半径 `radius` 为 0.22 至 1.25、转速 `speed` 为 −24 至 24。轮子不可相互重叠或穿过其他梁。
- 附件、风扇、动力与连接限制可以直接查阅源码。本题没有指定必装部件。

### 驾驶脚本 script

每秒读取 20 次状态，每条指令保持 9 个物理步。脚本为数值表达式、赋值、`let`、`if (...) { ... } else { ... }`，用换行或分号断句。支持算术、比较、逻辑、三元表达式和 `//` 注释。限制 6,000 字符、768 个词法单元。没有循环和宿主调用。

- 只读输入有 `t dt x y z vx vy vz speed heading turnRate up pitch pitchRate onGround detached`。角度用弧度，正东为 0，向南转为正。
- `tx tz dx dz dist` 表示当前路点、相对位置与距离。`goalX goalZ last` 表示最终目标和末点编号。写入整数 `point` 切换路点，从 0 起，下次采样生效。
- 至少给一个电机赋值。左右轮为 `left right`，也可按数组下标单独控制 `left0 right0 fan0 joint0 coil0` 等已有部件。输出为额定档位的比例，限于 [−1, 1]。轮速为负会反转，0 会制动。
- `m0` 至 `m7` 初始为 0，跨次保留。函数有 `abs sqrt sin cos atan2 min max hypot sign floor round wrap clamp`，常数为 `pi`。
