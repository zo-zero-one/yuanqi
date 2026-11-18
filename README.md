# 逐烬 · EMBERWARD

单人 3D 动作 Roguelite。你是一名披红斗篷的猎人，沿雾松古道穿过三处战场，带上猎弩或镜月环刃，用点射、蓄力、武技和闪避反击猎杀霜冠鹿王。战斗是实时 Three.js 场景，不是背景图；营地和图鉴使用另行绘制的幻想插画。无需账号或外部游戏服务。

![雾松哨境实机画面](docs/mistpine.webp)

工程入口：[系统架构](docs/architecture.md) · [交付看板](docs/progress.md) · [镜月武装与出招](docs/modules/forms.md) · [猎印终式](docs/modules/skills.md) · [元素战斗](docs/modules/combat.md) · [灯台与盾誓](docs/modules/encounters.md) · [工坊、表现与存档](docs/modules/presentation.md)

## Project Notes · 怎么玩

在营地点 **开始远征**。第一次移动或攻击之前，敌人和计时器都会等待。清理完雾松哨境与沉星祭坛，各有一次三选一遗物；鹿王庭是双阶段领主战。每局的刷怪方位和遗物选项会变化。营地可切换标准／梦魇，并查阅图鉴、操作手册与本机战绩。

| 操作 | 键鼠 | 触屏 |
| --- | --- | --- |
| 移动 | WASD 或方向键 | 左侧摇杆 |
| 点射／连射 | 点 J 自动锁敌，左键朝光标；跟着射速点三次出收招，按住可连续攻击，蓄满后松手打重击 | 点或按住射击／掷环；按钮亮起「松手重击」时松开 |
| 武器小技能 | Q：猎弩布置星雨；环刃提前召回，同时横扫近身敌人 | 点「武技」 |
| 闪避 | 空格；无移动输入时沿面向突进 | 闪避按钮 |
| 余火震荡 | E | 震荡按钮 |
| 猎印终式 | R（猎意满时） | 点右下方猎印 |
| 暂停 | Esc；失焦、切后台也会暂停 | 右上角暂停 |

- **雾松 · 棘羽群：** 棘铃蛾振翅时别一味后退：粉环中心也是安全区，可以贴身输出。把影狼引到金色爆萤花旁，闪避穿花，或让粉环扫过花心，就能借一场不伤自己的萤火爆发。
- **祭坛 · 星织会：** 织星司起手时会记下你的位置，十字裁线不会追踪，斜走便能脱身。站在折星棱镜旁诱它出手再离开，或直接用震荡敲响棱镜，双向星轨会打断沿线敌人。两处机关每波只可用一次；不使用也能通关。
- **猎装工坊：** 火弩朝同一目标累计三支主箭引爆；霜弩先标记，再近身震荡碎冰；雷弩先闪避，再用主箭跳电。两种形态都能配火、霜、雷，从第一局起可选，重试保留形态与元素。月轮飞出后追向你现在的位置：横移换一条回来时的切割路线。
- **猎印终式：** 主箭真正造成伤害、完美闪避都能积攒猎意。满印后可留到下一区域，也可边走边放：火弩「坠日」轰击一片地面，霜弩「霜脊」给直线敌人留下寒印，雷弩「巡雷」逐个追击。射击、闪避与震荡仍可照常使用。
- **战场取舍：** 前两区的青焰灯台可以跳过。战斗中守圈两秒，回 18 生命并获得六秒疾射；遇到盾誓岩卫，绕侧输出或用震荡、烬返破盾。
- **烬返反击：** 最后一刻穿过预警或擦过敌弹，震荡立刻就绪；3 秒内，下一发主击获得三倍伤害和贯穿；也可先按 Q 无视武技冷却，追加一圈打断震击。两种反击只选其一。普通闪避同样可用来拉开距离。
- **近身的理由：** 震荡可打断蓄力、清掉附近弹幕；靠近余烬会吸取它们并缩短震荡冷却。双生箭羽的侧箭也能在近距离打中同一目标。
- **战斗遗物：** 六件遗物分别改变散射、穿透、射速、震荡、闪避和续航；一局最多携行两件。层末回血，不必为了捡最后一枚余烬而拖延清场。
- **存档：** 只在胜负结算时写入战绩，保留最近 25 局与累计统计；中途退出不计。设置和记录使用当前浏览器的 `localStorage`，不上传，也不跨设备同步。当前进行中的战局不支持断点续玩。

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
```

- `browser_smoke.py`：验证键鼠、双指摇杆＋射击、横竖屏、失焦暂停、失败重试、静态资源及本地记录。
- `browser_win.py`：用测试帧钟和键盘事件实际打通三关、两度选遗物、击败鹿王并验证胜利记录；不读写游戏内部状态。规则测试另用三个固定种子回归标准难度通关。

- `browser_forge.py`：用实际装备入口、移动与触屏操作检查点灯奖励、雷弩充放电、重试和本机战绩。
- `browser_skills.py`：通过实际连射蓄满猎意，逐把武装检查终式起势、失焦暂停、释放、战绩与重试；触屏另查 320 像素宽和横屏操作区。

- `browser_forms.py`：从工坊真实选装，使用鼠标、键盘与 CDP 多指触控打出三拍、松手重击、召回、星雨和完美闪避 Q；另外验证失焦、系统取消触摸，以及 320px、390px 和横屏的六个控制区。

- `browser_frontier.py`：通过键鼠引诱两种敌招触发各自的场景机关，检查暂停保留引信、双指穿花及减少动态效果模式。`--shots` 取实机图；`--frames` 保存短片的连续帧。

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

- `public/art/`：本项目生成、剪裁与压缩的营地主视觉和三张区域插画，随仓库本地提供。README 的战场截图、终式三联图与实机短片均取自可玩构建。
- 角色、树木、鹿角、遗迹、地形材质、粒子、乐句和音效均由项目代码生成；没有使用《元气骑士前传》的模型、贴图、角色或音频。
- 标题字体 [Ma Shan Zheng](https://github.com/google/fonts/tree/main/ofl/mashanzheng) 和 [Cinzel](https://github.com/google/fonts/tree/main/ofl/cinzel) 以 WOFF2 子集随包提供；SIL Open Font License 在 `public/fonts/`。界面图标使用 Lucide。
