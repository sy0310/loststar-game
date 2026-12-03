# 五大星域与 Boss 美术

## 分层素材

| 星域 | 远景 | 中景与装饰 | 素材预览 |
| --- | --- | --- | --- |
| 深空星云 | 沉积色星云、恒星 | 星尘、星团、高度错开的恒星 | [深空星云](world/previews/r2_scene_deep.png) |
| 小行星回收区 | 暗灰星尘 | 立体矿石、断裂船体、工业抓取设施 | [小行星回收区](world/previews/r2_scene_salvage.png) |
| 破损环形空间站 | 蓝绿云雾 | 分段装甲环架、桁架、能源管线、工业照明和断片 | [破损环形空间站](world/previews/r2_scene_station.png) |
| 引力异常区 | 低亮度紫黑星云 | 巨型斜投影漩涡、环绕星尘和矿石层 | [引力异常区](world/previews/r2_scene_gravity.png) |
| 能量风暴区 | 青蓝能量云 | 远处能源设施、电弧及微粒 | [能量风暴区](world/previews/r2_scene_storm.png) |

三层分别以相机位移的 3.5%、12.5% 和 23% 平铺移动，切换沿用上一版的 180 秒区间，新旧景 2.5 秒交替过渡。“减少动态效果”固定背景视差并取消跨阶段过渡。实际雷区、热束、射弹和其他危险沿用原绘制与更新流程。PNG 预览只用于检查素材组合，实际画面来自浏览器执行游戏构建。

| 机体 | 装甲与攻击模块 | 素材预览 |
| --- | --- | --- |
| 星海守卫者 A | 三条舰首充能轨、左右分段重装甲、圆形红色核心 | [A](world/previews/r2_boss_guardian_a.png) |
| 星海守卫者 B | 半月形护甲机械环、中央甲板、橙色棱面核心 | [B](world/previews/r2_boss_guardian_b.png) |
| 裂隙织网者 | 两翼机械臂、双发射器、桥式后段和紫色核心 | [织网者](world/previews/r2_boss_weaver.png) |
| 机雷方舟 | 六个装填口、宽装甲、散热槽、橙色中门 | [方舟](world/previews/r2_boss_ark.png) |
| 双相裁决舰 | 双独立炮列、纵向分段与连接舰桥 | [裁决舰](world/previews/r2_boss_judicator.png) |

各机体分别绘制主体、护甲、攻击模块、核心、攻击闪光和解体动画。闪光跟随收到的实际攻击事件，守卫者闪光以活动光束的世界坐标和方向为准。装甲增加反光边缘和沉线，受击沿用现有命中事件，半血过渡和短入场光视觉独立。游戏仍用原演员条目计算碰撞圈、旋转、炮口、发射位和攻击。入场与阶段效果无需暂停，用户开启减少动态效果时可看到静态反馈。

## 资产复现

`world/source/` 为原生分层 PNG 和图集，`world/runtime/` 为引擎读取的最近邻 2× PNG，`world/manifest.json` 记录素材与运行文件 SHA-256、动画帧、锚点、边界和时长。图形与纹理用本仓库的生成器绘制，采用固定种子。

```sh
python3 design/star-salvage/v070/crazygames/quality-round2/art/draw_world.py --out /tmp/loststar-world-reproduction
diff -qr design/star-salvage/v070/crazygames/quality-round2/art/world /tmp/loststar-world-reproduction
```

使用 Pillow 9.5.0、NumPy 2.0.2 复现，45 项素材、120 帧、90 个 RGBA PNG 的生成结果逐字节相同。五张远景相对贴边像素的每通道平均差均小于一个 8-bit 色阶。其他层使用透明安全边界或模块内环绕采样以避免背景硬切边缘。

## 实机验收

- [五大星域同状态对照](evidence/world-scene-comparison.jpg) 汇总旧版、美术候选版的普通与密集战斗。普通状态每次 30 敌同屏。高密度状态使用实际雷暴蜂群和星环奇点攻击，共 34–35 个敌方单位，18–24 枚敌弹和 8–16 道电弧。两套构建的角色位置、血量、攻击、特效计数和危险状态逐项一致。
- [四个 Boss 及星海守卫者 A/B](evidence/world-boss-animation.jpg) 展示登场、蓄力、释放、二阶段、死亡的实机截帧。`C0` / `C1A` / `C1B` 同状态核对旋转、所有碰撞圈、六索引炮口与发射器、实际敌弹和危险区、伤害和掉落。守卫者 A 与 B 的火光分别通过真实光束坐标及方向核验，舰身朝向和射击方向分离时依然对齐。
- [四个 Boss 的实机动画](evidence/world-boss-motion.mp4) 为 C1A 测试场的 1080p、25 fps 无声录屏。先播放四种登场与战斗事件，再经实际伤害进入第二阶段并击破。结尾的奖励卡由游戏实机弹出。
- [破损空间站 C0 原图](evidence/old-station-30-enemy.png) [破损空间站 C1A 原图](evidence/new-a-station-30-enemy.png) [引力异常区高密度](evidence/new-a-gravity-dense.png) [能量风暴区高密度](evidence/new-a-storm-dense.png)。
- [守卫者 A 攻击原图](evidence/new-a-core-fire.png) [守卫者 B 攻击原图](evidence/new-b-core-fire.png) [程序化资产检查](evidence/source-verification.json) [完整浏览器报告](evidence/world-report.json)。
- 检查站点到引力区的 2.5 秒过渡、视差移动与减少动态效果。减少动态效果模式下完整显示新星域，新星域远景的相机偏移归零。

| 1080p Chromium 场景 | 旧版 C0 p95 / p99 | C1A p95 / p99 | C1B p95 / p99 |
| --- | --- | --- | --- |
| 能量风暴区，高密度，帧间隔 | 16.8 / 16.8 ms | 16.8 / 16.8 ms | 未测 |
| 能量风暴区，高密度，渲染函数 | 1.4 / 3.8 ms | 1.4 / 1.7 ms | 未测 |
| 守卫者蓄力，帧间隔 | 16.7 / 16.8 ms | 16.7 / 16.8 ms | 16.8 / 16.8 ms |
| 守卫者蓄力，渲染函数 | 0.4 / 0.8 ms | 0.4 / 0.6 ms | 0.3 / 0.4 ms |

每项记录 90 帧的正常浏览器帧循环，固定用于对照的仿真状态，帧间隔来自浏览器 RAF。完整游玩性能使用项目独立的实机报告。截图版本用真实运行游戏与本地 QA 路由构建受控场景，单次截图不等同于用户自然遇到敌人或同时解锁两条融合的时机。1080p 原始截帧的本地目录为 `/Users/shuhuayu/lostship-v070-review/round2-world-final-v2`。两份守卫者设计均已接入，最终视觉选择留给主创审核。

```sh
NODE_PATH=/Users/shuhuayu/loststar-game/node_modules node prototypes/salvage-survivor-demo/international/crazygames-round2-world-test.cjs \
  http://127.0.0.1:45830/ http://127.0.0.1:45831/ http://127.0.0.1:45832/ /tmp/loststar-world-qa
```
