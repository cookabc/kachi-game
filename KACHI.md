# Kachi 交易街

用 Game-Anything 制作的中文投资冒险游戏。手绘交易街与猫头鹰经纪人阿知串起资金分配、限价下单、财报估值、期权到期、杠杆压力和钱包安全六段原创委托。所有公司、行情、金额与评分都是教学模拟。

在工程根目录运行：

```sh
npm install
npm run dev
```

`npm run dev` 启动静态服务并打印本地地址。鼠标或触屏点委托票上的操作；键盘用 Tab、Enter，Esc 暂停或继续。URL 参数：`?seed=1042` 固定情景，`?fast=1` 缩短开场动画，`?lang=zh-CN` 显式声明语言（本包只提供中文）。暂停菜单可以输入编号重开，结算页可以重玩同一情景或换一个情景。

## 检查

- `npm run test:kachi` —— 规则与环境的单元测试（20 项），测试文件 `scripts/kachi-investor/rules.test.mjs` 位于仓库脚本目录，不进游戏包。
- `node harness/cli/ga.mjs verify games/kachi-investor` —— 平台校验：包布局、套件、状态机、截图与评审门槛。报告写进 `games/kachi-investor/qa/`，该目录属于流程目录，不进包。

## 独立静态包

`npm run build` 按 `harness/kits/schemas/package-layout.json` 的白名单把游戏导出到 `exports/kachi-investor/`（本地产物，不提交）。用任意静态 HTTP 服务打开其中的 `game/index.html` 即可离线游玩，不需要整个仓库。

## 包内结构

- `ga.json` —— 清单：标题、时长、调色板、语言目录。
- `game/rules.js` —— 六站规则、三档难度、风险线与判分。每站一行：三张票、押上的钱、结算方式和记住的误解。
- `game/main.js` —— 只画规则给出的观测，并把点击转给内核。
- `game/scene.js` —— 手绘街景的云影、灯光与盖章火花（canvas）。
- `game/i18n/` —— `zh-CN.json` 提供标题、副标题与路标；`character.zh-CN.json` 提供阿知的台词。
- `agents/informed.mjs` —— 自带智能体；`requirements.json` —— 可复核的状态断言。
- `design/` —— `domain.md`（知识边界）、`rules.md`（规则与判分）、`knowledge.json`（能力清单）、`levels.json`、`art.md`、`palette.json`。

## 状态

自动检查的结果与命令写在 `RUN.md`。规则套件、状态机、渲染、可读性、动效等自动检查已通过；`ga trust` 已签署（`agents/informed.mjs` 只读委托单上公开的字段，mastery 在 64 个留出种子上 100% 通关）。规格评审、独立试玩与首屏评审的结论与具体构建指纹绑定，文案一改就失效，需要随构建重做，所以平台上的整体结论仍是未通过。项目只交付一个完整包，不使用 `overrides/` 或 `supplements/`。

## 模型边界

不模拟真实交易费用、税务、保证金档位、行权交割或链上交互；钱包一站是本地情景，不接收真实地址、私钥或助记词。资料入口：[投资入门指南](https://github.com/xuchonglang/investing-for-beginners)、[Investopedia](https://www.investopedia.com/)。本项目使用原创关卡，仅保留原资料链接。

## 更新

0.2.0：六站委托重做为一屏一决策，票据式操作、盖章回执、钱袋风险线与三档难度；桌面排版按 1920×1080 重排（正文 ≥18px）；阿知台词改由 `game/i18n/character.zh-CN.json` 提供；每站证据面板给出一个公开延伸阅读链接；杠杆保证金下限统一为 $1,000（各档现金都在 $6,000 以上，这个下限实际不会触发）；开场目标行按三条过关条件写全（盖章、得分、钱袋风险线）；最近五局的得分列跟随委托得分（`good`/`target`）；第 3 站估值表的“每股赚”改为“每股盈利（EPS）”；窄于 1600px 或矮于 900px 的窗口里，开场卡改为在窗口内居中，标题不再被裁到屏幕外。
