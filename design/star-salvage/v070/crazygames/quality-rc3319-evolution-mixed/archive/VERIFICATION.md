# RC3.3.19 固定审核归档校验

在研究基线 `fe6960c`，构造器当前预期和固定审核 ZIP 的 29 个成员比较，成员集合一致，28 项内容一致。唯一差异是内嵌 `README.md`。归档 README 是 `894127b` 的交付说明，`871f35a` 之后的仓库 README 补入主创最终 A 签收和下一阶段安排，并调整相关措辞。当前 README、原始归档与嵌入游戏均保留字节。

- 审核 ZIP SHA-256 `ae35e5e16339e7fbb95cfa9752dc8a6fe7ed633adf0d6c4b8fecfcc1c7b406ed`
- 内嵌 RC3.3.18 A 游戏 SHA-256 `12488295912c5256040701c69154735db146df1fa02c16d00050773c9f6e887d`
- [归档 README 快照](README.894127b.md) SHA-256 `af74e028f59cd7dd13d7ae191566dd272d1b6e97694b23384eb3b31c6e7d8eff`

在 RC3.3.19 目录执行 `python3 package.py --verify` 核对 ZIP 容器哈希、完整性、无重复成员、全部成员逐字节、媒体及嵌入游戏和现存 SHA-256 文件。执行 `python3 package.py --verify-signoff` 单独核验[现有 README](../README.md)中的后补签收正文。后续文档更新可纳入现版 README，历史签收节由固定摘要保护。

原工作流失败于成员比较。 [失败记录](https://github.com/sy0310/loststar-game/actions/runs/48209990005)
更新后的推送与 Draft PR 核验均通过。 [Draft PR 校验](https://github.com/sy0310/loststar-game/actions/runs/48211990532)
