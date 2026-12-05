# RC3 像素界面与装备素材

视觉依据是 A01 的舰体装甲、能源核心和四条融合轮廓，以及 A04 的等级、配件和操作层级。界面使用原有实际游戏场景，源设计板作为参考。两套候选共用图标与等级数据。A 采用青色电路与铆接金属，B 使用紫罗兰、棱晶节点和能量舱。综合候选选 A，原因是 907×510 下普通卡、进化卡与暂停状态的色彩层级更清楚。主创签收待定。

[A01 原始板](https://github.com/sy0310/loststar-game/blob/fc6e9d7/design/star-salvage/v070/crazygames/art-direction/concepts/A01-player-and-fusions.png) · [A04 原始板](https://github.com/sy0310/loststar-game/blob/fc6e9d7/design/star-salvage/v070/crazygames/art-direction/concepts/A04-ui-vfx-collectibles.png)

## 图标与组件

- 29 个主要武装与配件、7 个无尽强化、6 个功能件，共 42 个 ID。每个 ID 有 32×32 和 64×64 两张透明 PNG，共 84 张。
- 源脚本分别在两个原生像素网格绘制轮廓与色阶。64 像素层额外绘制接缝、高光、接点和导电轨，32 像素层压缩细节以保留识别性。为边缘留出透明像素。
- 电弧、电网和蜂群共用电极与导线语言，主炮和壁垒共用炮身及电能色层。矢量推进用独立的双向推进翅片，专属校准带独立瞄准识别。
- 8 张透明边框组件用于两种皮肤的面板、奖励板、黑色插槽与按钮。等级节点、线束、焦点、音量与键盘反馈由运行时呈现。卡片进入时机件线束分段移动，正文与真实选卡仍可立即操作。系统偏好或暂停面板中的减少动态开关可禁用新版动效。
- 图册中的 PNG 可放大，装载卡、暂停、图鉴和实际操作见 [HTML 审核](review/index.html)。[原生资产与 SHA-256](art/generated/index.json) · [原生绘制脚本](art/forge.py)

## 文字

文字采用 Fusion Pixel 12px 2026.11.10。中英标题、按钮和卡片标题使用简体比例版。航时、数字和等级用等宽版，长中文与英文说明保留协调正文。两套 WOFF2 本地装载，在中文 1920×1080 与英文字体 821×462、907×510 和四档触控视口中验过。

[上游正式发布](https://github.com/TakWolf/fusion-pixel-font/releases/tag/2026.11.10) · [OFL 1.1](art/fonts/OFL.txt) · [上游字形依赖许可证](art/fonts/LICENSES/)

## 实际预览

八个进化预览采用冻结 RC2 的单进化实机画面，四个融合继续采用同战斗规则下的真实实录。起始预览为 RC3 正常预约、出航与实际命中录制。动画及视频在用户打开时读取，未知高级武装对应的节点不会实例化媒体。

[八个单进化片段来源](art/preview/provenance.json) · [起始攻击与真实购买](art/preview/starter-provenance.json)
