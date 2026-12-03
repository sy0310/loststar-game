# v0.7.0 品质升级 · 美术方向与本地 Codex 执行入口

主创认可 2026-12-03 四张生成概念稿的华丽方向，要求验证本地能否真正达到这一级品质。**四张概念图不是已通过审核的正式素材、不是运行截图、不代表新玩法已批准。** 以下实施规范与原 PNG 清单为本轮正式交接。

- [分阶段实施与验收任务书](IMPLEMENTATION.md)
- [现有 74 项资源与重制映射](ASSET_MAP.md)
- [四张原图清单（原始文件 SHA-256 / Git blob SHA-1）](concept-manifest.json)
- [原图导入脚本](import_concepts.py)
- 原 [v0.7.0 执行与模型记录](../README.md) 与 [Draft PR #6](https://github.com/sy0310/loststar-game/pull/6)

## 原图状态
当前连接能提交文本，但容器无法解析 api.github.com，且图片工具返回不含可传入 GitHub blob API 的原始字节（仅图像句柄）。本次四张原 PNG 已完整校验并另提供 `lostship-v070-art-originals.zip`；仓库中先提交清单、任务书、映射和导入程序，**实际 PNG 尚待本地导入/提交**。不要将原图清单当作图已上传。导入之后下面四个路径才存在。不要重新生成代替原件。

| ID | 原文件（导入后） | 用途 |
|---|---|---|
| A01 | [A01-player-and-fusions.png](concepts/A01-player-and-fusions.png) | 主舰与终极融合 |
| A02 | [A02-enemy-roster.png](concepts/A02-enemy-roster.png) | 敌方单位与Boss |
| A03 | [A03-space-biomes-and-props.png](concepts/A03-space-biomes-and-props.png) | 战场与环境道具 |
| A04 | [A04-ui-vfx-collectibles.png](concepts/A04-ui-vfx-collectibles.png) | UI、特效与拾取物 |

## 本地执行第一步
在本地仓库确认工作树及 PR #6 分支（不清理用户已有文件）。下载完整 ZIP 至本地后：
~~~bash
git fetch origin
git switch codex/crazygames-v070-relaunch
git pull --ff-only origin codex/crazygames-v070-relaunch
python3 design/star-salvage/v070/crazygames/art-direction/import_concepts.py "/实际路径/lostship-v070-art-originals.zip"
python3 design/star-salvage/v070/crazygames/art-direction/import_concepts.py --verify-only
git add design/star-salvage/v070/crazygames/art-direction/concepts
git diff --cached --stat
git commit -m "art: archive four original v070 concept boards"
git push origin codex/crazygames-v070-relaunch
~~~
如果当前分支有未提交变更或发生远端冲突，先保留并隔离工作，不强制覆盖；必要时新 worktree 检出远端分支。只提交明确指定的原图。用 PR changed files 与远端 blob SHA 复核原图 4/4；成功后更新本 README 的原图状态。若文件未到齐，明确 BLOCKED，不擅自用相似图替代。

之后执行 IMPLEMENTATION.md，从 G0/G1 到 G5，先实现并交付 A01 真正像素素材、A01 实机切片与逐状态对照，再推进整套，不直接发布。
