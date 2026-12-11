# Kachi 交易街

在 Game-Anything 工作区根目录运行：

```sh
npm run dev
```

也可直接运行 `node harness/cli/ga.mjs serve games/kachi-investor`。打开命令打印的本地地址。种子参数示例：`?seed=1042`。

玩法：开始后逐站查看委托条件和右侧证据，点击一项交易操作，再查看资金变动、条件完成情况及规则明细。六站走完后按三件事判定：盖章站数、得分门槛、钱袋是否守住风险线。新手档 3 站 / 45 分 / 风险线 $6,000，标准档 6 站 / 70 分 / $7,000，严格档 6 站 / 85 分 / $7,500。每站的章要求该站三张检查单全过。收益和得分分开计算。

键盘：Tab 切换控件，Enter / 空格操作，Esc 暂停或继续。手机使用触屏；小屏允许页面纵向滚动。暂停菜单可以输入情景编号并重新开局。结算页可重玩原情景、切换情景或展开六站复盘。最近五局由 Game-Anything 内核保存在当前浏览器本地。

此包使用系统中文字体和本地素材，不依赖远程字体或真实交易服务。需要通过 HTTP 服务器打开，因为页面会读取同包 ga.json；直接双击 file:// 不受支持。

本地完整规则测试：`npm run test:kachi`（20 项）。自动检查（打开、确定性、可读性、i18n、交互、动效、美术密排、复盘、难度、平衡、规则决定胜负）已全部通过；整体结论仍未通过：规格评审、新手上手试玩与首屏评审的结论都与具体构建指纹绑定，本轮改了开场文案后旧结论失效，需要重做。下列四条命令对应的就是这些仍需外部评审的项：

```sh
node harness/cli/ga.mjs session review games/kachi-investor --host manual   # R1–R11 的评审结论
npx ga session blind games/kachi-investor --host manual                     # 新手上手试玩
node harness/cli/ga.mjs verify games/kachi-investor --only firstlook        # 独立首屏评审
node harness/cli/ga.mjs trust games/kachi-investor                          # 审阅 agents/informed.mjs 后签署
```

上面四条命令要在完整的 Game-Anything 仓库里运行；独立导出包不含 `harness/`，按文末的静态服务方式打开即可游玩。

盲测包由 `ga session blind --out` 生成，包内 `ga.json` 只写 id、version 和 entry；游戏启动要读 `env` 声明，所以打包后先把本包的 `env` 块补进盲测包，再用静态服务试一局确认能开局：

```sh
node -e "const fs=require('fs');const p='/var/tmp/kachi-blind-pack/ga.json';const r=JSON.parse(fs.readFileSync('games/kachi-investor/ga.json'));const b=JSON.parse(fs.readFileSync(p));b.env=r.env;fs.writeFileSync(p,JSON.stringify(b,null,2))"
```

人类试玩意见与自动测试分开记录。

独立导出包无需安装 Node 依赖。在解压后的 `kachi-investor` 目录启动任意静态 HTTP 服务，例如 `python3 -m http.server 8000 --bind 127.0.0.1`，再打开 `http://127.0.0.1:8000/game/index.html`。
