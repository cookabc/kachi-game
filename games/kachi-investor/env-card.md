# Kachi risk-bounded decisions

A deterministic, turn-based investment adventure with six original commissions. Policies receive visible constraints and market evidence. They do not receive future prices, RNG state or seeds in public observations.

- Actions: 20 stable discrete IDs, three per decision. Each reachable nonterminal state has exactly one idle action.
- Version 0.4 replaces the five-contract action with `call-2`. This is one contract on the second company. `trialPrice` is the public exercise scenario, not the hidden settlement.
- Duration: up to six choices from start to result; the browser presents each commission and receipt at the player's pace.
- Observation: active station, cash in US cents, score, visible reserve and price limits, earnings cue, strikes and premiums for two calls, hypothetical expiry price, announced stress dip and wallet request type.
- Reward: zero during play, final success +1 or failure −1. Score is independent of realized investment return.
- Tasks: three difficulty tiers change cash reserves, single-stock caps and option-risk budgets. Train 100000–199999; heldout 400000–499999; showcase 700000–709999. Scenario: commissions.
- Baselines: legal random versus a transparent rules-informed policy in agents/informed.mjs. No learning-improvement claim is made.
- Rules: game/rules.js is shared by browser and the Game-Anything environment. game/ga-kernel.js and game/env-runtime.mjs are reused under MIT.
- Boundaries: synthetic prices and scenarios, no real investment recommendations, brokerage, wallet, secrets or financial data services.

Launch: `node harness/cli/ga.mjs env games/kachi-investor` from the workspace root. Example JSONL: `{"id":1,"op":"reset","params":{"seed":400001,"split":"heldout","difficulty":1,"scenario":"commissions"}}`.
