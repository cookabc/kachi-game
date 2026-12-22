# Kachi 交易街

[English](README.md) · **简体中文**

**Kachi 交易街** 是一款原创虚构的六站投资交易游戏。把一万美元虚拟资金分成几个口袋，看买卖盘、读财报、买看涨期权、坐一趟杠杆过山车，最后守住钱包的风险线。每一站有三张票可选，挑一张、拿到回执，就能盖上一枚章。不用账号、不用真钱，也不构成投资建议。

<!-- BEGIN SITE BADGES -->

[![Node.js 20.10 or later](https://img.shields.io/badge/Node.js-20.10%2B-339933?style=flat&logo=nodedotjs&logoColor=white)][node-requirement] [![Python 3.10 or later](https://img.shields.io/badge/Python-3.10%2B-3776AB?style=flat&logo=python&logoColor=white)][python-requirement] [![自动检查](https://img.shields.io/github/actions/workflow/status/cookabc/kachi-game/test.yml?style=flat&logo=githubactions&logoColor=white&label=CI)][ci-workflow] [![MIT 许可证](https://img.shields.io/badge/License-MIT-yellow?style=flat)][project-license]

<!-- END SITE BADGES -->

[试玩][play-kachi-investor] · [游戏指南](KACHI.md) · [本地试玩](#本地试玩)

![Kachi 交易街开场画面：选择难度，和阿知一起开始六站之旅](games/kachi-investor/store/readme/kachi-ready.webp)

## 怎么玩

- **六站**：分配资金、限价下单、财报估值、期权到期、杠杆压力和钱包安全。
- **三档难度**：新手、标准和严格。标准与严格档要集齐六枚章，并守住分数和风险线。
- **夜市**：分金币、给三家店挂价签、调挡跑过山车，点亮三盏灯再逛一晚。
- **过山车**：第五站交票后，看看哪辆车停在了低谷，收盘时两辆车各剩多少钱。
- **邮局**：面包坊、灯塔和邮局的来信；集齐三枚邮票拿到「金牌邮差」称号。
- **阿知**：每做一个选择，阿知都会给提示、反应和回执。
- **离线可玩**：可导出单文件 HTML；音效可选，减少动态效果下过山车改为手动选站。

<table>
<tr>
<td width="50%" valign="top"><img src="games/kachi-investor/store/readme/kachi-station.webp" alt="第 1 站：把现金分进宽基 ETF、单股和现金三张票"><br><b>第 1 站 · 分配资金</b><br>先给钱找几个口袋，再挑一张票。</td>
<td width="50%" valign="top"><img src="games/kachi-investor/store/readme/kachi-options.webp" alt="第 4 站的三张期权票试算对比"><br><b>第 4 站 · 期权到期</b><br>先「换张票看」，再决定买哪张。</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="games/kachi-investor/store/readme/kachi-night.webp" alt="夜市：调挡跑过山车，看保证金和清算线"><br><b>夜市 · 三摊</b><br>分金币、挂价签、调挡跑过山车。</td>
<td width="50%" valign="top"><img src="games/kachi-investor/store/readme/kachi-mobile.webp" alt="390 px 手机上的 Kachi 交易街第 1 站"><br><b>手机 · 390 px</b><br>整条街在手机上也能完整游玩。</td>
</tr>
</table>

## 本地试玩

需要 Node.js 20.10 或更高版本。

```sh
npm ci
npm run dev
```

打开终端打印的本机地址。`npm run build` 会在 `exports/kachi-investor.html` 生成离线单文件版，并在 `exports/kachi-investor/` 生成可静态托管的文件夹。

## 测试

```sh
npm run test:kachi
npm run build
npm run test:browser
```

完整命令和验收说明见 [KACHI.md](KACHI.md) 和 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 许可

代码与游戏内容采用 MIT 许可；第三方素材保留各自许可，列在 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

[node-requirement]: package.json
[python-requirement]: harness/agent-api/python/pyproject.toml
[project-license]: LICENSE

<!-- BEGIN SITE LINKS -->

[license-badge]: https://img.shields.io/badge/License-MIT-green
[node-badge]: https://img.shields.io/badge/Node.js-%3E%3D20.10.0-339933
[python-badge]: https://img.shields.io/badge/Python-%3E%3D3.10-3776ab
[ci-workflow]: https://github.com/cookabc/kachi-game/actions/workflows/test.yml
[gamehub]: games/
[play-kachi-investor]: https://kachi-game.vercel.app/

<!-- END SITE LINKS -->
