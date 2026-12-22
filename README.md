# Kachi 交易街

**English** · [简体中文](README_zh.md)

**Kachi 交易街** is an original, fictional six-stop investing game. Split $10,000 of virtual money into pockets, read order books and earnings, buy call options and ride a leverage coaster — then keep your wallet above the risk line. Every stop offers three tickets; pick one, get a receipt and earn a stamp. No account, no real money, no investment advice.

<!-- BEGIN SITE BADGES -->

[![Node.js 20.10 or later](https://img.shields.io/badge/Node.js-20.10%2B-339933?style=flat&logo=nodedotjs&logoColor=white)][node-requirement] [![Python 3.10 or later](https://img.shields.io/badge/Python-3.10%2B-3776AB?style=flat&logo=python&logoColor=white)][python-requirement] [![CI workflow](https://img.shields.io/github/actions/workflow/status/cookabc/kachi-game/test.yml?style=flat&logo=githubactions&logoColor=white&label=CI)][ci-workflow] [![MIT License](https://img.shields.io/badge/License-MIT-yellow?style=flat)][project-license]

<!-- END SITE BADGES -->

[Play][play-kachi-investor] · [Game guide (中文)](KACHI.md) · [Run locally](#run-locally)

![Kachi 交易街 opening screen: choose a tier and start the six-stop journey with Azhi](games/kachi-investor/store/readme/kachi-ready.webp)

## How it plays

- **Six stops** — allocation, limit orders, earnings, option expiry, leverage pressure and wallet safety.
- **Tiers** — practice, standard and strict. Standard and strict need all six stamps plus the score and risk line.
- **Night market** — hand out coins, hang price tags on three stalls and tune the coaster. Light three lanterns to stay another night.
- **Coaster** — after the fifth ticket, see which car stops in the trough and how much money each car has left.
- **Post office** — letters from the bakery, the lighthouse and the post office; collect three stamps for the Gold Postman title.
- **Azhi the owl** — hints, reactions and receipts follow every choice.
- **Offline** — single-file HTML export, optional sound and a reduced-motion path that turns the coaster into manual stops.

<table>
<tr>
<td width="50%" valign="top"><img src="games/kachi-investor/store/readme/kachi-station.webp" alt="Station 1: split the cash into broad-market ETF, single stock and cash tickets"><br><b>Station 1 · Allocation</b><br>Split the cash into pockets before picking a ticket.</td>
<td width="50%" valign="top"><img src="games/kachi-investor/store/readme/kachi-options.webp" alt="What-if comparison for three option tickets at station 4"><br><b>Station 4 · Option expiry</b><br>Compare three tickets before choosing.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="games/kachi-investor/store/readme/kachi-night.webp" alt="Night market: tune the coaster's leverage and watch the margin line"><br><b>Night market · 3 stalls</b><br>Split coins, set price tags, tune the coaster.</td>
<td width="50%" valign="top"><img src="games/kachi-investor/store/readme/kachi-mobile.webp" alt="Kachi 交易街 on a 390 px phone: station 1 with tickets"><br><b>Phone · 390 px</b><br>The whole street fits on a phone.</td>
</tr>
</table>

## Run locally

Requires Node.js 20.10 or later.

```sh
npm ci
npm run dev
```

Open the address printed by the dev server. `npm run build` exports the offline single-file HTML at `exports/kachi-investor.html` and the static folder `exports/kachi-investor/`.

## Tests

```sh
npm run test:kachi
npm run build
npm run test:browser
```

The full command list and acceptance notes are in [KACHI.md](KACHI.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Code and game content are MIT licensed; third-party assets keep their own licenses, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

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
