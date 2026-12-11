# EV07 图标与精灵制作记录

A 大型图标为紧凑的三棱装置，保留 W07 紫晶、合金支架、青色固定件。B 为叉翼和三枚错层晶体，靠宽窄差和负空间区分。两图的原始生成素材为 a.png、b.png。取透明主体后适配 32–128 px，使用二值透明边缘，重控色板。16 和 24 px 使用独立重画的识别轮廓。

实战节点、晶片、碎片、出射、命中和转折分别绘制为原生透明逐帧像素，未从 UI 图缩切；绘制脚本见上级 draw_art.py。独立帧和目录索引分别存于 art/a、art/b。图集采用最近邻 2× 导出配合现有运行时，绘制定位来自真实引擎事件。

## 生成提示

### A

One original transparent sci-fi inventory icon for the Lostship game evolution Kaleidoscope Array. Signed W07 reference is a six-sided elongated bright fuchsia optical crystal in a split engraved lilac metal bracket with tiny cyan screws. Crisp late-1990s pixel art clusters and edges, restrained specular highlights, real engraved mechanics and gemstone facets, readable silhouette at a tiny square. A single compact device centred on true transparent alpha with quiet margin. No scenes, letters, border, generic magic orb, lightning, halo, projectiles, large continuous tracing lines, stars or blur. Keep lavender steel with dark gaps, raspberry glass geometric facets and small warm neutral accents. Slight three-quarter view. A Hex Crystal Matrix. A dominant tall sharp hexagonal magenta prism intersecting a buried stack of three narrower plum glass prisms. Two parallel wide industrial U harness cheeks, angular light alloy shoulders and plated optical collars form a distinct rugged compact triangular silhouette. The three grouped optical faces suggest a tightly packaged module for a six-node array; no floating elements.

### B

One original transparent sci-fi inventory icon for the Lostship game evolution Kaleidoscope Array. Signed W07 reference is a six-sided elongated bright fuchsia optical crystal in a split engraved lilac metal bracket with tiny cyan screws. Crisp late-1990s pixel art clusters and edges, restrained specular highlights, real engraved mechanics and gemstone facets, readable silhouette at a tiny square. A single compact device centred on true transparent alpha with quiet margin. No scenes, letters, border, generic magic orb, lightning, halo, projectiles, large continuous tracing lines, stars or blur. Keep lavender steel with dark gaps, raspberry glass geometric facets and small warm neutral accents. Slight three-quarter view. B Refractive Crown. A radically different broad forked star-crown optical assembly with three separated triangular glass cusps of distinct heights. Widely forked silver-lilac bracket arms with deeply cut spaces between their points, a thin triangular socket and a small central pale pink focus. Layered fuchsia and violet crystal fragments attached by distinct low profile mounts, a splayed crown silhouette with angular color breaks. No ring and no bolts of light.
