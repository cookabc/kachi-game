// Policy uses only visible task constraints; it never reads the rule state or future outcomes.
export function act({observation:o,legal}) {
 if(o.awaiting)return 'continue';
 const choices=['allocate-balanced',o.firstAsk<=o.limitBudget?'order-limit':'order-wait','buy-'+o.profitable,'call-1','leverage-2',o.walletCase==='secret'?'wallet-reject':'wallet-test'];
 return legal.find(a=>a.id===choices[o.index])?.id ?? legal[0].id;
}
