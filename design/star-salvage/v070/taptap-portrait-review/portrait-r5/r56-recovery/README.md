# TapTap R5.6 续关与航行难度

基于 R5.5 中英文开发包。进化晶体生成和读档上限共用同一个函数，按原局规则允许 4 或 5 次折射。未更改存储结构和难度表。错误提示可关闭，进入航行记录等工具页时隐藏。未就绪时点继续会重试初始化。首页三档按钮同步原有难度值，续关保留存档规则。

## 构建和测试

在本目录执行以下命令。需要 Python 3、Node、可用的 Playwright 及 Chromium、WebKit。若 Playwright 安装在其他仓库，可用 NODE_PATH 指向其 node_modules。

```sh
work=$(mktemp -d)
for lang in cn en; do
  zip=packages/lostship-taptap-r5.6-recovery-$lang.zip
  python3 package.py "$lang" "$zip" --check
  unzip -q ../r55-ui/packages/*-$lang.zip -d "$work/$lang"
  unzip -q "$zip" -d "$work/new-$lang"
  for engine in chromium webkit; do
    (cd "$work" && node "$OLDPWD/verify.cjs" "$lang" "$engine")
  done
done
```

去掉 --check 并指定新输出路径即可重新生成 ZIP。verify.cjs 在独立浏览器上下文中创建新局并注入 02:05 的晶体存档，先在旧版触发错误，再在同源新版验证续关，另测 6 次折射仍拒绝且不改写原局。没有读写玩家手机数据。跨 TapTap 包的实际存档可见性需真机确认。
