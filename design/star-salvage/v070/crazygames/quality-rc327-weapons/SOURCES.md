# 第三批武器原图与制版

六张 UI 母图由内置 ImageGen 分别制作，原始透明画布 1536×1024，保存在 `sources/`。各图包含一个设备的六个独立绘制格。上排 64/96/128，下排 16/24/32；小格侧重辨识轮廓与发光部件。提取脚本逐格裁切并记录来源坐标，二值化透明边缘、最近邻落格并量化色板。原图、制版以及裁切位置均可复查。

| 原图 | 造型提示 |
| --- | --- |
| prism-a | a clear single bold magenta-pink tall rhombus prism gripped by two separated silver-lilac metal crescent prongs, small cyan optical axis, unmistakable twin jaw fork with magenta crystal |
| prism-b | three distinct magenta luminous crystalline facets clustered into a triangular trihedral array locked into a dark violet triangular optical chassis, pale gold contact points, unmistakable triangle with three windows |
| gravity-a | compact heavy bronze-purple toroidal gravitational anchor: circular dense nearly-black center, two alternating lilac regulator rails, three evenly separated copper-orange clamp fins, three orange sensor ticks, a few purple emission cells on ring |
| gravity-b | heavy mechanical square diamond-gravity cage with four thick articulated violet and burnished copper corner tines, central very dark plum square singularity set into an octagonal steel collar, clear cobalt-violet conduits and tiny copper locks |
| repairpod-a | short rectangular white-steel green-lit ship repair module with two forward articulated gold-jointed welding arms, mint green crystal battery, real grippers, stepped silver armor, strong horizontal silhouette like a maintenance bay |
| repairpod-b | original compact round twin-welding maintenance module: a circular silver-violet frame holding two clearly opposed bent mechanical claws, bright mint-green core in a dark center, small copper joints, robust circular silhouette with a prominent gap |

共用提示要求原创横屏太空游戏装备、3×2 等分透明图集、每格中心安全边距、斜视机械装甲、左上光源、深墨色暗部、清晰像素、无文字及格线。每格使用对应的机械细节和识别精度。内置工具生成的斜视母图只用于 UI；游戏俯视素材由 `draw_sprites.py` 按实际尺寸独立制版。各状态的透明 PNG、最近邻图集和 SHA-256 分别保存在 `art/native/`、`art/sheets/` 与 `art-manifest.json`。
