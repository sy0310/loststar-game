# 现有素材映射 · 74 个资源 ID（基线 PR #6）

从实际 `prototypes/salvage-survivor-demo/src/art-catalog.js` 读取：74项 = 19 actor、29 icon、17 sprite、7 atlas、1 background、1 effect。现有 `sync_runtime.py` 从多版 production manifests 生成 catalog/balance；原始生产图与 @2x 导出必须成套更新或使用新候选映射，不能直接改生成文件绕过校验。现行 `art.js` 加载强制 PNG 自然尺寸=2×nativeSize、frame 以 native 坐标记录、绘制默认 scale=2。提高精度必须控制视觉尺寸与真实碰撞/炮口锚点。

| 设计板 | 实际对应 ID | 处理要求 |
|---|---|---|
| A01 主舰 | player (24×24), thruster (96×24 4帧), cannon, repair_pod, bastion_mount | 先分层优化，不覆盖旧图；改 native 尺寸需统一锚点与渲染 |
| A01 雷暴蜂群 | drone+lock→hunterswarm；arc+capacitor→chainstorm；两者→thunderhive；drone_body,hunter_drone,hive_drone,thunder_relay | 真实六蜂机/电链按原规则；概念图示意数量不作数值依据 |
| A01 爆裂刃环 | missile+cooler→meteorbarrage；blade+magnet→spiralsaw；两者→blastwheel；missile_body,blade_body,blastwheel_hub | 实际环刃与爆破、导弹轨迹逐级对比 |
| A01 星环奇点 | prism+refraction→kaleidoscope；gravity+singularity→collapse；两者→eventhorizon；prism_crystal,eventhorizon_core,eventhorizon_ring,gravity_burst | 实际牵引、折射、脉冲、粒子不混为单纯黑洞装饰 |
| A01 星舰壁垒 | cannon+lens→piercebeam；shield+armor→reactiveaegis；两者→ionbastion；bastion_mount,beam_cap,rail_muzzle,shield_piece | 盾破反制和炮击实际命中；注意 shield_piece 在现有渲染中也用于 heal |
| A02 普通敌 | skimmer (24), wisp (24), ranger (24), tank (32), lancer (28), sentinel (32), minelayer (32), courier (32), watcher (40) | 概念板未列 tank/lancer/courier 也需保留；按实际 AI 和威胁辨识设计 |
| A02 精英 | elite(36), elite_raider(40), elite_warden(48), elite_reaver(40), elite_hive(48×40) | 5种实际 profiles hunter/raider/warden/reaver/hive，不用单一Boss换色 |
| A02 Boss | boss(48), boss_weaver(64), boss_ark(64), boss_judicator(64) | 4种实际 profiles core/weaver/ark/judicator，按两阶段攻击效果设计 |
| A03 场景 | deep_space (384×640) | 目前仅1张实际背景，其余4种主题是视觉提案，不是既有地图；先隔离背景层 |
| A03/A04 拾取/危险 | xp_crystal,scrap,shield_piece,threat,pulse；原 hazard 由 game.js 绘制 | 区分真实heal、经验、零件、敌弹；可破坏箱、盾掉落、刷新币、传送门暂为概念，不引入新机制 |
| A04 UI | 29 icon（主动/被动/进化/融合）、修理舱、原DOM UI | 真实 9 主动/8配件、6+6槽、8进化4融合；保留英中与实际数值；示意图中的虚构武器名/数值/评分不能直接采用 |
| A04 VFX | explosion(144×24,6帧), hit(96×24,4帧), thruster(96×24,4帧), rail_muzzle(144×24,6帧), gravity_burst/evolution_corona/fusion_nova(288×48,6帧) | 原7个 atlas + 程序特效，分层重做，真实事件触发与帧序 |
| A04 音频 | src/audio-engine.js, assets/audio 两首现有曲目 | 已有声音引擎及动态混音；不能凭图宣布已优化听感 |

## 精英和 Boss 机制（来自实际 balance.showcase）
| ID/profile | 攻击 | 半血二阶段（Boss） |
|---|---|---|
| elite / hunter | dash,fan | — |
| elite_raider / raider | dash,cross | — |
| elite_warden / warden | mine,beam,shock（0.3护甲） | — |
| elite_reaver / reaver | hook,dash | — |
| elite_hive / hive | escort,mine | — |
| boss / core | beam,shock,fan | beam,shock,cross |
| boss_weaver / weaver | spiral,splitbeam | spiral,splitbeam,hook |
| boss_ark / ark | siege,mine | siege,mine,cross |
| boss_judicator / judicator | pincer,dualburst | pincer,splitbeam,dualburst |

视觉色板以4张概念稿共同方向为基础：深靛 #1B0E3A、紫 #6A2EE6、粉 #F052D6、青 #00E4FF、浅青 #B7F6FF、象牙 #F3EAD9、琥珀 #FFB347、灰紫 #6B718C（示意图颜色标签有细小差异，本表是拟统一标准，实机需校正）。背景更暗更低饱和，玩家青白，敌方警告橙红，普通升级冷灰/青，进化琥珀，终极融合紫金/青紫；不要把所有颜色都用在每个物体上。原稿标题拼写、武器说明、道具功能以当前游戏代码校正。

## 每一生产素材的验收记录
ID / 原路径与原 SHA / 新原生尺寸 / native 与2x SHA / 图层文件 / 正向、中心、碰撞圈、喷口、武器锚点 / 实机比例 / 帧数与每帧ms / alpha与边界 / 使用位置 / 原/新对照证据 / 是否已认可 / 待修改。未做的条目不填“完成”。
