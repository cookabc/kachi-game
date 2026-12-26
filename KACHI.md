# Kachi 交易街

阿知带你逛六站。用一万美元虚拟资金分口袋、看卖盘、读盈利、买看涨期权、坐一趟杠杆过山车，最后守住钱包。每站挑一张票，拿到回执就能继续走。

## 试玩

在仓库根目录运行 `npm ci`，再运行 `npm run dev`，打开终端打印的本机地址。开发版通过 HTTP 读取游戏清单和中文台词。

开场选新手、标准或严格。默认标准档，情景编号 1042。用 `?seed=1042&tier=practice` 可以直接打开同一情景的新手档。难度参数支持 `practice`、`standard`、`strict`。相同编号和难度能重现同一局。

- **操作**　点击、触屏或用 Tab 选票，Enter 或空格提交。Esc 暂停或继续。暂停菜单可以换编号重开。
- **接着玩**　在同一标签页刷新，开场可继续上次未走完的一局，或从头开始。只保留最近一局的情景、难度、版本和交票顺序，按规则重新计算回执。结算或重开会清除记录。浏览器禁止存储时仍能正常游玩。
- **逛街**　手机竖屏上，点店铺能看提示，点走过的站就能翻回执。小电车开向下一站时也能直接交票。手机横屏时路线在委托单下方。
- **夜市**　开场或途中都能去，亲手分金币、给三家店挂价签、调挡跑过山车。三摊随你挑，交错可以改，点亮三盏灯就能再逛一晚。回执独立保存在本机，不改正局的钱袋、分数和行情。
- **回执**　得分看有没有按委托办，盈亏看这趟行情。点「换张票看」可以用当时的钱袋和行情试算另两张票。展开每张票下的账单，后续各站沿用你原来的选择，重新计算保证金、盈亏、分数和印章。试算走到已完成的最后一站，跌破风险线就提前结束，不改原局成绩。
- **过山车**　第五站交票后，点「看过山车」。按下「低谷」瞧瞧哪辆车停住了，再看「尾盘」里两辆车各剩多少钱。没上车也能看，结算单里点第五站就能再坐一趟。
- **复盘**　结算时逐站点开对照。最近五局保存在本机浏览器，禁止本地存储时只在当前页面内保留。
- **来信**　过关后点阿知或来信。帮面包坊挂一张限价单，给灯塔调出回本价，再替邮局寄一枚测试币。办砸了可以再试，不扣分也不花钱。
- **集邮**　换个情景，下一家来信。重玩本局会收到同一封信。从开场的「集邮册」可以接着拆信，也可以重玩。每家保留最新一封，三枚邮票集齐就能拿到「金牌邮差」称号。
- **声音**　音效默认关闭，点击「音效关」可开启。急刹车、硬币落地、信纸翻动和邮戳落下各有声音。静音时看阿知的动作和回执就能跟上。开启系统的减少动态效果后，过山车改为手动选站。

| 委托 | 至少盖章 | 最低分 | 风险线 |
| --- | ---: | ---: | ---: |
| 新手 | 3 | 45 | $6,000 |
| 标准 | 6 | 70 | $7,000 |
| 严格 | 6 | 85 | $7,500 |

一站的三项条件全过才盖章。标准和严格档的六枚章意味着满分。严格档还提高了现金要求，收紧单股上限和期权预算。任一站结算后钱袋低于风险线，会提前收摊。

## 导出和验证

`npm run build` 从交付白名单生成两个版本。直接双击 `exports/kachi-investor.html` 就能离线玩。需要静态托管时使用 `exports/kachi-investor/`，打开根目录的 `index.html`。这个入口只需再请求两张插画，适合并发连接数有限的小型服务器。Game-Anything 验证仍走 `game/index.html`，通过 HTTP 读取各个模块。线上阅读链接需要联网，游戏本身无需外部服务。

```sh
npm run test:kachi
npm run build
npm run test:browser
npm run test:opening
npm run test:post
npm run test:night
npm run test:mobile
npm run test:coaster
npm run test:navigation
npm run test:railway
npm run test:motion
npm run test:sound
node harness/cli/ga.mjs spec-check games/kachi-investor --lint
node harness/cli/ga.mjs assets check games/kachi-investor
node harness/cli/ga.mjs verify games/kachi-investor
```

浏览器测试需要 Playwright Chromium。`test:browser` 检查六站流程，`test:post` 连走三局、拆信、重载集邮册，`test:mobile` 检查三档难度下的手机布局。`test:coaster` 检查暂停、跳站、清算停留和账本，`test:motion` 检查角色动作、快速重开和减少动态效果。`test:navigation` 检查短屏结算、横屏操作和暂停前后的焦点，`test:railway` 检查店铺点击、车轮位置、连续交票和重开。`test:night` 检查三摊交单、换题、夜市存档和主线隔离。以上八项默认使用离线 HTML。要检查静态包，先启动 HTTP 服务，再设置 `KACHI_URL` 为该服务的完整游戏入口。测试截图在 `exports/kachi-previews/`。

`test:opening` 对比两个静态入口的首站，核对根目录的请求数，在模块版模拟慢加载和资源中断。`test:sound` 直接渲染音效模块，检查两种采样率下的信号、静音和中断。平台全量结论还需要独立首屏、盲测与规格评审，不能用自动试玩代替。

外部首屏评审的截图问答和语义判分默认每次请求最多等 90 秒。网络较慢时，可在运行验证的终端执行 `export GA_FIRSTLOOK_TIMEOUT_MS=300000`，把单次等待延长到 5 分钟。设置无效时沿用默认值。

## GitHub Actions

- **Kachi** 在游戏、打包脚本或首屏评审改动时运行规则测试，构建两个版本，再用 Chromium 检查首屏评审、加载、夜市、手机布局和音效。手动运行还会检查六站通关、过山车、动画、导航、邮局和电车。
- **Test** 在框架或公共依赖改动时运行四组完整测试。**Templates** 在模板相关改动时自动检查素材包与组合，手动运行会额外生成所有模板的验证报告。

三个工作流都可以在 Actions 中选择 **Run workflow**。同一分支连续推送时，后一次触发的同名工作流会取消前一次运行。手动运行与自动运行互不影响。

## 维护入口

- [规则及判分](games/kachi-investor/game/rules.js)和[模拟边界](games/kachi-investor/design/domain.md)共同定义六站金额与限制。
- [委托与回执](games/kachi-investor/game/commissions.js)、[角色对白](games/kachi-investor/game/i18n/character.zh-CN.json)和[界面流程](games/kachi-investor/game/main.js)控制各站的呈现。
- [街坊来信](games/kachi-investor/game/letters.js)只接收情景编号。[集邮册](games/kachi-investor/game/post-office.js)与[邮票插画](games/kachi-investor/game/postage.js)不写入六站交易记录。
- [六站街道](games/kachi-investor/game/skyline.js)和[阿知电车](games/kachi-investor/game/tram.js)由[路线控制](games/kachi-investor/game/railway.js)按委托进度更新。过山车使用与内核动画帧相同的游戏时钟，开场和暂停所花的时间不会延迟发车。
- [街景](games/kachi-investor/game/scene.js)和[音效](games/kachi-investor/game/sound.js)独立于规则随机数。
- [阿知](games/kachi-investor/game/azhi.js)与[过山车](games/kachi-investor/game/coaster.js)的状态和时序见[动作与声音](games/kachi-investor/design/animation.md)。
- [验收脚本](scripts/kachi-investor/)保留在仓库，独立包不包含开发脚本和过程材料。

公司、行情和任务均为虚构教学情景。游戏不提供投资建议，不连接真实资金或钱包。保留[投资入门指南](https://github.com/xuchonglang/investing-for-beginners)与 [Investopedia](https://www.investopedia.com/) 供延伸阅读，未导入原文或插图。
