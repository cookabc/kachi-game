// Policy uses only visible task constraints; it never reads the rule state or future outcomes.
export function act({observation:o,legal}) {
 const choices=['allocate-balanced',o.firstAsk<=o.limitBudget?'order-limit':'order-wait','buy-'+o.profitable,'call-1','leverage-2',o.walletCase==='secret'?'wallet-reject':'wallet-test'];
 const station=Math.min(o.index,choices.length-1);
 return legal.find(a=>a.id===choices[station])?.id ?? legal[0].id;
}
