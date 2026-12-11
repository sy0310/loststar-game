# FU02 素材来源与制作

- 图标母稿以签收的 `meteorbarrage-128.png` 和 `spiralsaw-128.png` 为风格参考，由内置 ImageGen 分别生成 A、B。母稿原始透明文件为 [A](art/source/a.png) 和 [B](art/source/b.png)。
- 两套俯视战斗精灵、切光与爆闪各帧以原生像素网格重画，保留逐帧 PNG。16／24／32 px 版来自各自精简俯视图，64／96／128 px 从图标母稿裁除透明边距、整理有限色板并输出硬像素 alpha。[制图源文件](draw_art.py)
- 灰白两翼、宽口轴承和铜舱为 A 的识别点。B 使用长短折角厚刃、裸露铜驱动块和更窄的断续橙铜冲击弧。

## 图标母稿提示词

两套共用约束

> Make one finished original commercial pixel-art spacecraft equipment inventory icon on completely transparent alpha, centered and isolated. The references are style and lineage only: the signed twin-scythe evolution icon and copper-capped meteor evolution icon. New fusion combines a precision powered orbital cutting blade with integrated copper contact-charge cartridges. True chunky clean hand-assigned pixel clusters, hard stepped edges and four shades of material, nuanced copper/steel, no outlines of light, no letters, no ring or background, no explosions, no separate missiles. Art should read at 32 game pixels and pristine at 128 px. Entire silhouette has large transparent margin. Square image, slightly three-quarter top view, detailed hardware.

A

> A double-ended compact sweeping twin-wing scythe with a round open bearing. Opposing long clean ivory-steel cutting wings curling in a diagonal S, each with a thin blue-grey shadow bevel. Visible finned split copper cartridges tucked behind the root on both wings. Fast elegant silhouette and distinct left/right width.

B

> An angular offset heavy impact cleaver, an asymmetric lightning-zig silhouette. Large forward broad tungsten cleaver in two hard-chamfered segments, smaller hooked counterblade across compact hexagonal dark-steel pivot. Three short orange copper explosive cylinders exposed along diagonal spine with open black vents. Industrial and heavy, no smooth S shape.
