# 逐烬 · EMBERWARD

单人 3D 动作 Roguelite。你是一名披红斗篷的猎人，沿雾松古道穿过三处战场，带上猎弩或镜月环刃，用点射、蓄力、武技和闪避反击猎杀霜冠鹿王。战斗是实时 Three.js 场景，不是背景图；营地和图鉴使用另行绘制的幻想插画。无需账号或外部游戏服务。

![雾松哨境实机画面](docs/mistpine.webp)

工程入口：[系统架构](docs/architecture.md) · [交付看板](docs/progress.md) · [镜月武装与出招](docs/modules/forms.md) · [猎印终式](docs/modules/skills.md) · [元素战斗](docs/modules/combat.md) · [灯台与盾誓](docs/modules/encounters.md) · [工坊、表现与存档](docs/modules/presentation.md)

**巢穴新委托 · 护送萤车。** 雾松清场后选「棘羽巢穴」，勾选护送再领遗物。第二波开始，走到蜜蜡车边就能推车。看到掠翅压低翅尖时，可以贴车截击，也可以抢到车外侧引走俯冲，再沿车辙回来。车壳能挨一次撞击，第二次会破裂。要在这一波清场前把萤卵送进石巢，送达时会有幼萤从车上飞起。[14.3 秒无声实录](docs/firefly-cart.mp4) · [四个战斗时刻](docs/firefly-cart.webp) · [规则与生产包验收](docs/firefly-cart-plan.md)

**环刃新武技 · 悬月铸轮：** 在猎装工坊选「镜月环刃 → 悬月铸轮」并确认。首按 Q 把月炉送到兽群前；横移再按 Q，月刃沿炉心切回你现在的位置。不急着收，炉缘两拍后会在原地合拢。一刀截住两个敌人可刷新闪避；两拍都擦中、再用炉心打中敌人可刷新震荡。两项每局各领一次，暂停可查。[玩法与实测记录](docs/moon-kiln.md)。

[11.5 秒无声实录：同一局打成双式猎谱](docs/moon-kiln.mp4) · [轮缘、合炉、回刃与暂停猎谱四格实帧](docs/moon-kiln.webp)。工坊使用原创炉具原画，局内是实时三维炉颚、槌银月刃和琥珀碎片。

**猎弩新武技 · 回翎扇阵：** 第一局就能在「猎装工坊」选回翎并确认装备。按一次 Q 把铜翎留在脚下；等追兵靠近，2.5 秒内向侧面移开 3 米，羽扇会从你的新位置扫回旧落点。站桩不会自动打；想打远处不动的敌人，换回默认「星雨钉阵」。[出招手记](docs/modules/forms.md) · [已合入的 PR #10](https://github.com/zo-zero-one/yuanqi/pull/10) · [回翎试玩提纲（暂缓）](docs/reverse-plume-plan.md#五人无提示对照) · [巢穴委托「护送萤车」](docs/firefly-cart-plan.md)。

[13.3 秒实机对照：星雨、回扫、挥空与收翎](docs/reverse-plume.mp4) · [仪主双轨中的回扫](docs/reverse-plume-rails.webp) · [静音／减动态触屏实帧](docs/reverse-plume-touch.webp)。开场左右是同一把火弩、同一雾松首波和相同输入的两次实录；武技音轨用游戏合成器按事件重建，不是现场全程录音。

![同弩同波：星雨锁敌、铜翎留地、换位打中和挥空](docs/reverse-plume.webp)

**密室新委托 · 碎镜围猎：** 雾松清场，预览「沉星密室」时可勾选委托，领第一件遗物才出发。前两波不变；末波两名执镜侍分守暗银镜台。靠近按 **E／震荡**，镜面向内塌掉，这一侧不再封路；或让仪主的双轨擦过镜台，锁定后走中缝，趁星环错轴蓄满反击。不接委托也能拿到完全相同的目镜、肩铠与重复补偿。[领地规则](docs/modules/territories.md#碎镜围猎密室的可选末波) · [交付计划及试玩提纲](docs/shattered-mirror-plan.md)。

[13.8 秒生产包慢放：震荡内塌、重压翻片与满弦反击](docs/shattered-mirror.mp4) · [普通双轨基线](docs/mirror-baseline.webp)。短片左侧是整帧，右侧是同帧局部放大；两次命中配同一份游戏合成器的原音色，不是全程录音。

![碎镜围猎：左镜主动拆除，右镜借压破碎](docs/shattered-mirror.webp)

## Project Notes · 怎么玩

在营地点 **开始远征**。第一次移动或攻击之前，敌人和计时器都会等待。雾松清场后，先选去向，再领一件遗物：保留默认的沉星祭坛，或改走棘羽巢穴、沉星密室。第二地区结束再选一次遗物，三条路最终都挑战同一位双阶段霜冠鹿王。每局的刷怪方位和遗物选项会变化。营地可切换标准／梦魇，并查阅图鉴、操作手册与本机战绩。

| 操作 | 键鼠 | 触屏 |
| --- | --- | --- |
| 移动 | WASD 或方向键 | 左侧摇杆 |
| 点射／连射 | 点 J 自动锁敌，左键朝光标；跟着射速点三次出收招，按住可连续攻击，蓄满后松手打重击 | 点或按住射击／掷环；按钮亮起「松手重击」时松开 |
| 武器小技能 | Q：猎弩默认星雨，或装备回翎后换位回扫；环刃默认召回并横扫身边；选铸轮则首次架炉、再按引月，不按合炉 | 点「武技」 |
| 闪避 | 空格；无移动输入时沿面向突进 | 闪避按钮 |
| 余火震荡 | E | 震荡按钮 |
| 猎印终式 | R（猎意满时） | 点右下方猎印 |
| 暂停 | Esc；失焦、切后台也会暂停 | 右上角暂停 |

- **为哪件装备出发？** 想把完闪接成一圈羽刃，去**棘羽巢穴**，把追兵引进蜜洼、贴身躲开琥珀巢母的羽潮；想让蓄力主击折射，去**沉星密室**，用折光台加快蓄力、穿过碎曜仪主双轨的中缝。两位领主的首胜和再胜各授不同装备，即时收藏，不必先打赢鹿王。战利品只戴一件，与护符独立。营地图鉴可预看，猎装工坊可随时摘戴。[完整路线与领主](docs/modules/territories.md) · [四件装备与重复掉落](docs/modules/spoils.md)。
- **雾松 · 棘羽群：** 棘铃蛾振翅时别一味后退：粉环中心也是安全区，可以贴身输出。把影狼引到金色爆萤花旁，闪避穿花，或让粉环扫过花心，就能借一场不伤自己的萤火爆发。
- **祭坛 · 星织会：** 织星司起手时会记下你的位置，十字裁线不会追踪，斜走便能脱身。站在折星棱镜旁诱它出手再离开，或直接用震荡敲响棱镜，双向星轨会打断沿线敌人。两处机关每波只可用一次；不使用也能通关。
- **首件永久护符 · 棘羽铃：** 雾松哨境的第一只棘铃蛾必掉；靠近金色铃光即可拾取，空槽自动佩戴，漏捡则在雾松清场时补收。完美闪避会在**起跳处**留下 4 秒萤种。把敌人留在种边，回身一箭或掷出月轮穿种，金翅绽开，只伤附近敌人。距萤种不超过 9 米、且种旁有敌可炸时，J／触屏会优先瞄种；鼠标依旧指哪打哪。猎装工坊可随时在两局之间摘下或戴回，不占层末遗物名额。
- **同弩双流派 · 星织梭：** 沉星祭坛首只织星司必掉。已经戴铃时，拾梭只入藏，不会替你换掉护符；可在暂停或择取遗物界面主动试戴。用同一把火弩，戴铃是迎上去完闪、回身穿种；换梭则是**蓄满松手打中 → 横移换角度 → 再蓄满松手 → 引追兵过线**。两个命中点固定在地上，可以两次射中正在移动的同一只鹿王。普通连射不布线。星芒沿线飞驰是敌人越线的反馈，不是自动扫屏。
- **猎装工坊：** 火弩朝同一目标累计三支主箭引爆；霜弩先标记，再近身震荡碎冰；雷弩先闪避，再用主箭跳电。两种形态都能配火、霜、雷，从第一局起可选，重试保留形态与元素。月轮飞出后追向你现在的位置：横移换一条回来时的切割路线。
- **猎印终式：** 主箭真正造成伤害、完美闪避都能积攒猎意。满印后可留到下一区域，也可边走边放：火弩「坠日」轰击一片地面，霜弩「霜脊」给直线敌人留下寒印，雷弩「巡雷」逐个追击。射击、闪避与震荡仍可照常使用。
- **战场取舍：** 前两区的青焰灯台可以跳过。战斗中守圈两秒，回 18 生命并获得六秒疾射；遇到盾誓岩卫，绕侧输出或用震荡、烬返破盾。
- **烬返反击：** 最后一刻穿过预警或擦过敌弹，震荡立刻就绪；3 秒内，下一发主击获得三倍伤害和贯穿；也可先按 Q 无视武技冷却，追加一圈打断震击。两种反击只选其一。普通闪避同样可用来拉开距离。
- **近身的理由：** 震荡可打断蓄力、清掉附近弹幕；靠近余烬会吸取它们并缩短震荡冷却。双生箭羽的侧箭也能在近距离打中同一目标。
- **战斗遗物：** 六件基础遗物改变散射、穿透、射速、震荡、闪避和续航。两座领地各有两件专属遗物，仍是一局最多携行两件。层末回血，不必为了捡最后一枚余烬而拖延清场。
- **存档：** 只有胜负才写入战绩，保留最近 25 局与累计统计；中途退出不计。护符收藏独立，拾取即存，下次远征或重试均沿用上次穿戴选择。设置和记录使用当前浏览器的 `localStorage`，不上传，也不跨设备同步。当前进行中的战局不支持断点续玩。

**双路领地实机：** [14.1 秒战斗慢放（无声）](docs/forked-frontier.mp4)：从雾松选路，依次看巢母的错时种荚、空心羽潮和仪主的三重晶印、双轨重压。以下上排为浏览器生产包的实际战斗，下排为工坊藏品原画，不是战斗建模。

![两线战斗与四件永久藏品](docs/forked-frontier.webp)

**同弩双流派实机：** [15.8 秒带游戏音效的对照短片](docs/starweave-shuttle.mp4)。同一把烬纹连弩、同一雾松首波，两次出征分别展示完闪回射和横移架线。银梭、双股织带与端头星座在敌人越线时实时绘制；工坊使用 GPT 生成的藏品原画。[规则与真人试玩提纲](docs/modules/combat.md#同一把火弩怎么试)。

![同波实机：棘羽铃穿种、星织梭落点、架线、越线](docs/starweave-shuttle.webp)

**棘羽铃实机：** [观看 9.5 秒含铃音的拾取与引爆短片](docs/thornwing-bell.mp4)。工坊画像使用 GPT 生图；铃光、萤种和爆发不是预渲染贴片。下图左上为护符原画，其余为局内画面。

![从棘铃蛾身上取铃，完闪留种，回身穿种引爆](docs/thornwing-bell.webp)

**边境异动实机：** [观看粉环、借招开花、十字裁线和折星反击](docs/frontier.mp4)（带招式说明，无声）。[敌人与场地规则](docs/modules/encounters.md)列有安全区、打断窗口与机关范围。

![棘羽群与星织会：读懂敌招，再借场景反击](docs/frontier.webp)

**镜月武装实机慢放：** [观看 13.2 秒出招短片](docs/moonwheel.mp4)（无声）：三拍收招、松手重击、星雨、移动召回、闪避反击。玩法与参数见[出招手记](docs/modules/forms.md)。

![星雨、回潮与烬返的生产包实机画面](docs/moonwheel.webp)

**猎印终式实机慢放：** [观看三种大招的 MP4](docs/hunter-arts.mp4)（无声；游戏内有独立起势和命中音效）。

![坠日、霜脊、巡雷在生产构建中的释放画面](docs/hunter-arts.webp)

![霜冠鹿王实机画面](docs/frostcrown.webp)

## 开发与验证

Bun + Hono + React + Vite，WebGL 2 与 Web Audio。独立检出后用 `bun install --frozen-lockfile` 安装。`bun run dev` 提供本地开发入口；在 Zo 上开发服务已由宿主管理，不要另起进程。生产构建写入 `dist/`，不会清理运行中开发服务的依赖缓存。营地只加载界面；战斗和 Three.js 在出征时按需加载。

```sh
bun run check
bun test
bun run build
```

浏览器回归可选：安装 Python Playwright（`python -m pip install playwright` 和 `python -m playwright install chromium`），再运行以下脚本。它们直接从本次 `dist/` 向隔离浏览器提供资源，不需要额外服务器或外网；可传 `--shots 目录` 输出实机截图。

```sh
python scripts/browser_smoke.py
python scripts/browser_win.py
python scripts/browser_forge.py
python scripts/browser_skills.py
python scripts/browser_forms.py
python scripts/browser_frontier.py
python scripts/browser_bell.py
python scripts/browser_shuttle.py
python scripts/browser_fork.py
```
- `browser_smoke.py`：验证键鼠、双指摇杆＋射击、横竖屏、失焦暂停、失败重试、静态资源及本地记录。
- `browser_win.py`：用测试帧钟和键盘事件实际打通三关、两度选遗物、击败鹿王并验证胜利记录；不读写游戏内部状态。规则测试另用三个固定种子回归标准难度通关。

- `browser_forge.py`：用实际装备入口、移动与触屏操作检查点灯奖励、雷弩充放电、重试和本机战绩。
- `browser_skills.py`：通过实际连射蓄满猎意，逐把武装检查终式起势、失焦暂停、释放、战绩与重试；触屏另查 320 像素宽和横屏操作区。

- `browser_forms.py`：从工坊真实选装，使用鼠标、键盘与 CDP 多指触控打出三拍、松手重击、召回、星雨和完美闪避 Q；另外验证失焦、系统取消触摸，以及 320px、390px 和横屏的六个控制区。

- `browser_frontier.py`：通过键鼠引诱两种敌招触发各自的场景机关，检查暂停保留引信、双指穿花及减少动态效果模式。`--shots` 取实机图；`--frames` 保存短片的连续帧。

- `browser_bell.py`：从空收藏实际击败首只棘铃蛾、跟随方位拾取、主动离场和刷新，检查摘戴不改战绩，验证键盘猎弩与减少动态效果的触屏月轮都能穿种引爆。`--shots`、`--frames` 可导出画面。

- `browser_shuttle.py`：从空收藏通过第一关，实取织星司的掉落；检查原铃保留、当局试戴、刷新与摘戴。用挣到的收藏在同一随机种子下对照两种打法，分别检查键盘和双指触屏、星线暂停与恢复。`--shots` / `--frames` 可录制证据。
- `browser_fork.py`：同一空档依次验证两线首胜、再胜、集齐后的补偿与经典路，核对营地换装、战斗内试戴及刷新后的新局。`--mobile` 以 390×844 触屏点路线／装备（战斗用键盘），`--shots` 取实机图，`--frames` 取领主招式连续帧。脚本验证掉落与存档，不衡量偏好。上一轮的[选路试玩提纲](docs/modules/territories.md#真人试玩掉落是否足以改变选路)保留供回顾；碎镜真人复猎的结果见[归档记录](docs/shattered-mirror-plan.md#7-试玩结果决定下一项投资)，下一轮的试玩问题见[回翎武技开发交接](docs/reverse-plume-plan.md)。
- `browser_mirrors.py`：真实输入完成普通、撤回、接单、两种碎镜、静音低动态双指环刃、失败重开及领主后退出刷新。`--cases press` 验锁轨、失衡和蓄满，`--nightmare --cases plain press` 对照梦魇；`--shots 目录 --frames 目录` 保存证据。普通路线另用 `bun scripts/compare_mirror_baseline.ts` 与上游基线逐步对照（需本地 Git 历史对象 `f9b2c10`）。
- `browser_plume.py`：同一空档验证工坊取消、确认、刷新、切环刃与切回猎弩，实打命中／挥空／超时、失焦重试以及三元素和两难度。`--cases pair field touch --shots 目录 --frames 目录` 取同波证据；`browser_plume_storage.py` 验完全禁用存储；`browser_plume_rails.py` 将开扇与真实双轨预警放在同一帧。
- `browser_kiln.py --expedition`：旧档、工坊确认／取消、失焦以外的手动暂停、三屏双指、两难度三元素、禁存储重试，以及铸轮经典路线通关。`browser_kiln_book.py --shots 目录 --frames 目录`：同一局实打两种猎谱、检查闪避刷新并导出正常动态画面；无实机钩子。
- `python3 scripts/browser_cart.py` 从营地实打普通巢穴与护送，复核猎弩迎击、双指环刃离车再送达、破壳、清场未送达、巢母收藏及鹿王战绩。`--shots 目录` 导出局内画面，`--frames 目录` 保存护送的连续帧。`--cases wheel --touch-size 320x700` 或 `844x390` 可复测窄屏和横屏。
- 可选的 WebGL2／音色回归：`YUANQI_LAND_WEBGL=1 YUANQI_SHUTTLE_WEBGL=1 YUANQI_PLUME_WEBGL=1 YUANQI_KILN_WEBGL=1 bun test`（需要 Chromium 和 Python Playwright）。普通 `bun test` 不要求浏览器。

| 位置 | 职责 |
| --- | --- |
| `src/game/types.ts`、`sim.ts`、`sim.test.ts` | 状态协议；可播种、可无界面测试的固定步长规则与碰撞检测 |
| `art.ts`、`environment.ts`、`view.ts`（均在 `src/game/`） | 原创分部件模型、三套地貌、实例化渲染、预警、投射物、打击数字与镜头 |
| `src/game/forms.ts`、`technique.ts`、`formMotion.ts` | 武器形态与出招参数，点按／松手、星阵和回程规则，以及对应实例化演出 |
| `src/game/skills.ts`、`artMotion.ts`、`ArtSeal.tsx` | 终式施放与命中时序、三种实时演出、猎意和触屏猎印 |
| `src/game/Play.tsx`、`play.css` | 60 Hz 模拟、键鼠和多点触控、HUD、暂停与结算 |
| `src/game/Camp.tsx`、`camp.css`、`logbook.ts` | 营地、手册、难度、图鉴与本机档案 |
| `src/game/sound.ts` | 实时合成音效与三套分区域配乐；尊重静音、暂停和首次用户手势 |

站点保留模板 `/_design` 与 `/api/hello-zo`。Zo 托管、发布与平台约束见 [平台开发参考](docs/zo-platform.md)。GitHub 仓库为 `zo-zero-one/yuanqi`；推送源码不等同于公开部署游戏。

## 素材

- `public/art/`：营地主视觉、区域与岔路插画、委托卡、猎装和图鉴原画均随仓库本地提供。回翎原画用于工坊；局内的羽匣、扇刃和命中碎金由 Three.js 实时绘制。README 单列概念图和生产包战斗截帧，短片的音轨来源见各自说明。
- 角色、树木、鹿角、遗迹、地形材质、粒子、乐句和音效均由项目代码生成；没有使用《元气骑士前传》的模型、贴图、角色或音频。
- 标题字体 [Ma Shan Zheng](https://github.com/google/fonts/tree/main/ofl/mashanzheng) 和 [Cinzel](https://github.com/google/fonts/tree/main/ofl/cinzel) 以 WOFF2 子集随包提供；SIL Open Font License 在 `public/fonts/`。界面图标使用 Lucide。
