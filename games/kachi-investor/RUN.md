# Kachi 交易街

在 Game-Anything 工作区根目录运行：

```sh
npm run dev
```

也可直接运行 `node harness/cli/ga.mjs serve games/kachi-investor`。打开命令打印的本地地址。种子参数示例：`?seed=1042`。

玩法：开始后逐站查看委托条件和右侧证据，点击一项交易操作，再查看资金变动、条件完成情况及规则明细。完成六站后，委托得分至少 70 分为胜利。收益和得分分开计算。

键盘：Tab 切换控件，Enter / 空格操作，Esc 暂停或继续。手机使用触屏；小屏允许页面纵向滚动。暂停菜单可以输入情景编号并重新开局。结算页可重玩原情景、切换情景或展开六站复盘。最近五局由 Game-Anything 内核保存在当前浏览器本地。

此包使用系统中文字体和本地素材，不依赖远程字体或真实交易服务。需要通过 HTTP 服务器打开，因为页面会读取同包 ga.json；直接双击 file:// 不受支持。

本地完整规则测试：`npm run test:kachi`。目前为可试玩版本；Game-Anything 的高级平衡、难度和规则决定胜负检查尚未通过，未作为 GameHub 上架版本发布。人类试玩意见与自动测试分开记录。

独立导出包无需安装 Node 依赖。在解压后的 `kachi-investor` 目录启动任意静态 HTTP 服务，例如 `python3 -m http.server 8000 --bind 127.0.0.1`，再打开 `http://127.0.0.1:8000/game/index.html`。
