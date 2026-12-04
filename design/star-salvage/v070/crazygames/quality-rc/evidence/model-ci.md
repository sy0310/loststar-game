# 模型实验与 CI 身份

480 局已知配对在 Ubuntu 24.04 / Node 26.8.2 完成 16/16 分片。与本地先完成的 381 个相同案例逐项比对，结束时间、击杀、船体、最终武装和完整选卡序列一致。原始配对表使用同一 CI 队列的数据。[配对 CI](https://github.com/sy0310/loststar-game/actions/runs/47258998792)

三项接触控制及刃环不变对照合计 64 局，16/16 CI 分片成功。每个分片发布计划、编译规则 SHA 与原始结果。独立种子验证、候选选择策略敏感度与历史死亡复跑在本地同版本 Node 运行。[接触控制 CI](https://github.com/sy0310/loststar-game/actions/runs/47260557766)

冻结包校验所在的 CI 五项全部通过。电影、机库、EG2 备选 ZIP 的 SHA-256 及来源身份与本地校验一致。[固定包 CI 检查](https://github.com/sy0310/loststar-game/actions/runs/47259010667)

发布 31 分钟实机和完整模型数据后的 PR 检查五项全部通过。后续补录压力数据和验收资料沿用同一固定包。[审阅提交 CI](https://github.com/sy0310/loststar-game/actions/runs/47262562267)
