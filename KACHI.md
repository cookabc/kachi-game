# Kachi 交易街

用 Game-Anything 制作的中文投资冒险游戏。手绘交易街与猫头鹰经纪人串起资金分配、限价下单、财报估值、期权到期、杠杆压力和钱包安全六段原创委托。所有资金与行情均为教学模拟。

在工程根目录运行：

```sh
npm install
npm run dev
```

命令会打印固定本地地址。鼠标或触屏点击委托单上的操作；键盘可用 Tab、Enter，Esc 暂停或继续。结算后可重玩同一情景或换一个情景。URL 的 `?seed=1042` 固定情景；暂停菜单也可输入编号再重新开局。

规则测试：`npm run test:kachi`。浏览器验收：`node games/kachi-investor/tools/browser-smoke.mjs`，先保持开发服务器运行。自动检查报告保存在本地 QA 目录，人类试玩记录与自动结果分开。

游戏包：`games/kachi-investor/`。规则：`game/rules.js`；界面：`game/main.js`、`game/style.css`；素材与来源：`game/assets/manifest.json`；知识边界：`design/domain.md`。模型未覆盖真实交易费用、税务、保证金档位、行权交割或实际链上交互。

资料入口：[投资入门指南](https://github.com/xuchonglang/investing-for-beginners)、[Investopedia](https://www.investopedia.com/)。依用户选择，本项目使用原创关卡并仅保留原资料链接。

独立静态包：运行 `npm run build` 导出到 `exports/kachi-investor/`。它包含运行所需的图像、内核、规则与环境文件，无需复制整个 Game-Anything 仓库；通过静态 HTTP 服务打开 `game/index.html` 即可。

验证状态：[verification.md](games/kachi-investor/design/verification.md)。用户已确认视觉方向，并反馈前两站目标和操作清楚；高级平台上架检查仍有未通过项。截图与详细报告保留在本地，不随源码提交。

0.1.1：阿知会跟着选择说短对白，任务与回执改为更口语的表达；新增结算账本、盖章、复盘提示，修复最近五局记录。`npm run test:polish` 检查键盘交接与六次结算后的记录保留。
