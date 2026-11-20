# 逐烬｜系统架构

这是游戏工程索引，不是托管说明。平台细节见 [Zo 平台](zo-platform.md)；本轮范围与可验证状态见 [交付看板](progress.md)。

[猎弩替换 Q「回翎扇阵」](reverse-plume-plan.md)由 `State.bowSkill` 保存本局选择，临时铜翎只在 `Technique.plume`。Q 在移动前落锚，`plume.ts` 在实际移动后处理一次有限扇区与敌人碰撞圆的相交；只有 `hurtEnemy` 结算伤亡。`plumeArt.ts` 按锚和事件作画，首次带回翎出征才分配模型，不读取玩法随机数。

**悬月铸轮**只在装备此技的环刃局创建 `kilnBook`，跨波保留领奖状态；炉体 `technique.kiln` 在清波或重建出招状态时移除。`kiln.ts` 用同一组半径和时间处理轮缘／引月／合炉，移动结算后锁定引月终点。表现只消费带序号的 `kilnCue`，不按贴图或动画结算。[双收招和双式猎谱](moon-kiln.md)。`bun scripts/compare_mirror_baseline.ts --kiln` 对 `5e06864` 的两种弩技及默认环技做完整状态逐步深比较，不剔除字段。

## 玩家路径与系统边界

```mermaid
flowchart LR
  Camp[营地 / 难度 / 猎装] -->|创建一局| Run[PlayLoop]
  Input[键鼠 / 多点触控] -->|归一化 Input| Run
  Run -->|固定 1/60 秒| Sim[纯规则模拟]
  Content[武装数值 / 遭遇配置] --> Sim
  Sim -->|原地更新 State 和带序号的 Effect| Run
  Run -->|只读场景状态| View[Three.js 场景与实例批次]
  Run -->|低频快照| HUD[React HUD / 遗物 / 结算]
  Run -->|按事件 ID 去重| Audio[Web Audio 音效与配乐]
  HUD -->|选遗物| Sim
  Run -->|终局一次| Book[本地战绩]
  Book --> Camp
```

**真相只有一份。** 战斗结果由 `src/game/sim.ts` 驱动，不由画面、音频或 React 决定。输入给意图，不给命中结论。渲染丢帧不能让弹丸穿过目标；镜头震动也不能改变敌人攻击范围。业务模块不从 `view` 或 `Play` 反向导入。

| 层 | 主入口（`src/game/`） | 持有 / 禁止 |
|---|---|---|
| 营地与本机档案 | `Camp.tsx`、`Armory.tsx`、`logbook.ts` | 选择出征参数、保存偏好及终局摘要；不保存半场快照，不上传 |
| 会话与输入 | `Play.tsx` 的 `PlayLoop` | 将键盘、指针和触屏转换为同一 `Input`；暂停、失焦或切后台清输入并冻结时钟 |
| 合约与规则 | `types.ts`、`sim.ts` | `State`、可播种随机数、序号、移动/射击/预警/掉落/转场；不得使用 DOM、音频时钟 |
| 本轮领域模块 | `arsenal.ts`、`field.ts`、`skills.ts`、`forms.ts`、`technique.ts` | 元素触发、场地判定、终式时间轴与武器出招单独实现；调用战斗内核提供的伤害与表现回调，避免重复结算 |
| 表现 | `art.ts`、`fieldArt.ts`、`environment.ts`、`view.ts`、`artMotion.ts`、`formMotion.ts`、`ArtSeal.tsx`、`FieldHud.tsx`、`sound.ts` | 世界单位显示范围、时间和方向；消费规则事件。不从粒子碰撞反推伤害 |
| 宿主 | `server.ts`、`vite.config.ts`、`src/App.tsx` | 本地 Bun/Hono 提供入口；战斗包按需载入。无联机或游戏后端要求 |

## 一局的生命周期

1. 从营地新建状态，布置首波；首次有效操作前不走战斗时钟。三维初始化失败只影响此战局，仍可返回营地。
2. `requestAnimationFrame` 累计时间，按固定步长处理移动、技能、敌人、预警、弹丸、场地和清场。键鼠与摇杆共享冷却、无敌与碰撞规则。
3. `fight → reward → fight` 发生两次；领取遗物才切区。转场清除屏上的敌弹、旧目标与临时状态，保留本局配装、遗物和统计。
4. `fight → won/lost` 为终态，只写一次档案。主动退出不算胜负。返回营地或重试时释放 WebGL、音频、指针捕获、监听和动画循环。

## 关键合约

- 世界使用 XZ 平面，面向角 `atan2(dx,dz)`，单位为弧度；位置和半径使用世界单位，持续时间是模拟秒。伤害扣减、击杀掉落和打断统一入口，二次反应不得递归触发自身。
- `state.seed` 仅服务玩法；模型纹理、火花的随机性不能消耗它。给定种子、模式、猎装与输入序列应复现同一结果。
- 持久存储只依赖当前浏览器 `localStorage`；增加摘要字段时兼容旧记录。两种基础武器、三个元素仍可直接玩，不设货币或在线验证。两件可选护符分别由首只棘铃蛾和织星司保底掉落；收藏与战绩分开保存，一次只戴一件。
- 帧内事件和常驻状态分离：常驻护盾、占点进度从状态绘制；爆炸、连锁、碎盾等一次性反馈带事件序号，音频不能因 HUD 刷新而重播。

## 验收分层

规则层用 Bun 独立构造确定性遭遇，验证正常路径与边界；渲染、输入和存档用 Playwright 加载真实生产包，保留 WebGL 2，不通过测试钩子改血和跳关。视觉检查需覆盖战斗中、选装、临时效果与窄屏触控；主观手感另以真人试玩衡量，不能用脚本胜率代替。
模块入口：[双形态出招与回刃](modules/forms.md) · [猎印终式与演出](modules/skills.md) · [元素与命中链](modules/combat.md) · [灯台和盾卫](modules/encounters.md) · [工坊、战场呈现与战绩](modules/presentation.md)。

## 边境异动

`frontier.ts` 生成新敌人的锁定几何；`sim.ts` 使用同一个 `inside` 判定猎人是否受伤、敌招是否真的扫过机关中心。棘铃蛾的安全内圈和十字裁线的四块空地不能在渲染时填成危险区。`landmarks.ts` 保存本波机关的 `ready → primed → spent` 状态与触发来源；新波重置，鹿王庭不创建。`broodArt.ts`、`frontierArt.ts`、`landmarkArt.ts` 只读规则，地物底座合入场景网格，花瓣、星梭和星轨复用实例批次。区域图鉴和战斗目标均说明如何反制与借招。具体范围和时序见[遭遇编排](modules/encounters.md)。

## 护符：收藏与战局分开

`bell.ts` 保存本局掉落实体、闪避起点、萤种与引爆次数；`sim.ts` 用投射物扫过的实际线段，按先后判定目标与种子。`shuttle.ts` 管理星梭掉落和单槽换装；蓄满松手弹依碰撞先后取首个合法命中，`tripThread` 比较同一敌人前后两个固定步的位置，带上敌人体积检查有端点的星线；不会由特效回调补伤害。`charmVault.ts` 的 `emberward.charms.v2` 只存两件的拥有状态和一个激活项，首次读取时兼容 `bellVault.ts` 的 v1 铃档案，不改旧战绩、不保存战局。拾取后退出也保留护符，但不伪造胜负。规则不访问 DOM 或存储；游戏内渲染和音效只读状态及事件。

## 远征岔路

`routes.ts` 定义替代区的三波敌人、地形范围、首领预警与安全区。`PlayLoop` 等玩家领取遗物才把去向交给 `chooseRelic`；`view.ts` 只按当前地区和路线选择地貌、敌模与特效。`spoils.ts` 处理战斗内授予和触发，`spoilsVault.ts` 独立保存领主收藏。`logbook.ts` 的可选 `hunt` 是终局摘要，不充当藏品账本；旧版记录不补写。入口与验收见[双路领地](modules/territories.md)及[玩家界面](modules/fork-ui.md)。

## 碎镜围猎：规则事件与战场常驻物

`mirrors.ts` 只管理密室第三波的两座镜台、守卫绑定和失衡时钟。`chooseRelic` 在首次领物时才接收 `vault` 的可选布尔参数；不写永久存储。`sim.ts` 先结算本步震荡，再结算真正落地的有限轨道；同一组双轨共享 `cast` 标识，逐台碎一次、失衡最多一次。援卫计入实际击杀目标，但不掷物，不推进原每五杀的掉心序列。`mirrorArt.ts` 绘制带受击底座的镜框、玻璃切片和残留物；音画从 `Effect.mirrorCue` 取因果，缩减动态、暂停不会改变判定。

`bun scripts/compare_mirror_baseline.ts` 取本地 Git 历史中 `f9b2c10` 的规则，与不接委托的当前版本同种子、同输入逐步深比较。覆盖三路、两难度、火霜雷×猎弩环刃；不访问网络。 同一脚本加 `--plume` 切换至 `b475f87` 基线，再把普通密室和接受碎镜委托分开比较；只排除并显式检查新增的默认武技字段，所有旧字段仍逐步深比较。
