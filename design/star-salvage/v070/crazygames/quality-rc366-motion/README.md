# 失物号 · CrazyGames RC3.6.6

| 候选 | 无 SDK | SDK |
| --- | --- | --- |
| 横屏 ZIP | [独立运行](packages/lostship-v070-rc3.6.6.zip) | [CrazyGames 适配版](packages/lostship-v070-rc3.6.6-sdk.zip) |

[SHA-256](packages/SHA256SUMS) · [同轮 TapTap R5.7](../../taptap-portrait-review/portrait-r5/r57-motion/README.md)

两个版本分别继承各自的 RC3.6.5。进化晶体的生成与续关校验共用规则，解决合法五次折射存档无法进入的问题。异常数据仍会被拒绝，提示可关闭。保留横屏的键盘操作、原难度选择器和融合轨道。引力锚、坍缩星核和星环奇点共用 R5.7 向心轨迹，三个预览均由横屏脚本在隔离敌群中重新录制。

[旧包读档错误](evidence/before.png) · [修复后的首页](evidence/after.png) · [续关实战](evidence/play.png) · [SDK 首页](evidence/sdk-home.png)

## 检查结果

- 两包分别通过素材、键盘、UI、续关测试。使用相同浏览器存储从 RC3.6.5 迁入 02:05 的模拟存档，验证 5 次可继续、6 次拒绝且保留、记录页返回、关闭提示和困难模式新局。
- SDK 模拟适配器收到开始、停止、重新开始，阻断 SDK 下载后仍能开局。独立包未注入适配器。[独立版记录](evidence/cg.txt) · [SDK 记录](evidence/sdk.txt)
- 每个横屏包分别检查 1280×720 英文及 854×480 中文各 16 屏。两个竖屏包各检查 390×844 Chromium 和 360×640 WebKit 各 18 屏。共 136 屏，无页面异常和横向溢出。后期画面使用隔离存档快进，窄屏纵向滚动仍可能需要。
- [四包测试记录](evidence/matrix.json)包括各屏名称、每场状态与事件 SHA-256 摘要。每包 21 件武装与两组混装各跑普通和密集场景，共 184 场。每场 6 秒，按 24 Hz 推进。横屏两包与 RC3.6.5 独立版同种子逐帧状态、事件相同，采样绘制差异限于三个重力武装和相关混装。[文件核验](evidence/files.txt)包括清单与预览解码。
- 尚待 CrazyGames 平台内 SDK、TapTap 真机、完整自然长局和主创验收。未发布。

## 复核

需要本目录、RC3.6.4、RC3.6.5 和同级平台的 portrait-r5/r56-recovery、r57-motion。Python 3 使用清单校验父包和输出文件。Node 测试使用 Playwright、Chrome、Chromium、WebKit，视频解码需要 FFmpeg。

```sh
python3 package.py packages/lostship-v070-rc3.6.6.zip --check
python3 package.py packages/lostship-v070-rc3.6.6-sdk.zip --sdk --check
here=$PWD
work=$(mktemp -d)
unzip -q ../quality-rc365-ui/packages/lostship-v070-rc3.6.5.zip -d "$work/old"
unzip -q packages/lostship-v070-rc3.6.6.zip -d "$work/cg"
unzip -q packages/lostship-v070-rc3.6.6-sdk.zip -d "$work/sdk"
cd "$work"
for game in cg sdk; do
  node "$here/tests/verify.cjs" "$game"
  node "$here/tests/shots.cjs" "$work/$game" "$game-shots" landscape en chromium
  node "$here/tests/shots.cjs" "$work/$game" "$game-small" small-landscape zh chromium
done
```

tests/summary.py 汇总已有报告。复测时把四个解包入口放在 web/cg、web/sdk、web/cn、web/en，另放 web/old 作为横屏 RC3.6.5 基线。用 R5.7 的 evidence/server.cjs 在本机提供 web 目录，用 evidence/audit.cjs 依次采集 old 至 baseline、cg 和 sdk 至 audit、cn 至 tap、en 至 narrow。横屏使用 VFX_SIZES='[[854,480,1]]'，竖屏沿用 R5.7 说明中的尺寸。竖屏截图目录与横屏同名规则，使用 portrait 与 small-portrait。tests/check_packages.py 直接检查 web 下的四个包。
