# 实验 CI 与固定包身份

已知 288 局筛选、48 局配装和 48 局强化选择共 384 局按登记计划在 Ubuntu 24.04、Node 26.8.2 完成，16 个分片均通过。其中与本机先完成的 164 个同输入结果比对，163 个记录相同。单个 V2/T2 刃环样本在两个宿主均到 40 分钟截尾，最终第二融合、血量和击杀不同。采用同一 hosted 队列的整批数据比较，保留差异。[初筛 CI](https://github.com/sy0310/loststar-game/actions/runs/47272390960)

V1 的 144 局 T1/T2/T3 宿主复跑 16 个分片全通过，本机与 hosted 的结束时间、血量、击杀、最终武装和接触计数一致。[V1 复跑 CI](https://github.com/sy0310/loststar-game/actions/runs/47272860280) · [跨宿主对照](precise-cross-host.json)

RC1 / EG2 归档通过原始固定包校验。T1 包沿用 RC1 资源清单，源码冻结 `67f35a8`，默认运行时 SHA-256 `675181c27164f021e2cb9e5e738006742365b04105445b5020da1d83ee5bb0e9`。本机及 CI 使用可执行的 ZIP 字节、规则迁移、标准组与追击契约核查。[RC1 CI](https://github.com/sy0310/loststar-game/actions/runs/47265840022) · [T1 固定包 CI](https://github.com/sy0310/loststar-game/actions/runs/47274842316) · [独立验证 CI](https://github.com/sy0310/loststar-game/actions/runs/47274566991)

独立复验的 240 局在 16 个 hosted 分片成功完成，结束时间、血量、击杀、构筑和接触计数均与本地相同。报告使用完整 hosted 队列。[独立跨宿主验证](holdout-cross-host.json)
