// Compare public ticket terms against the trial price, never the hidden close.
export function act({ observation: o, legal }) {
  const choices = [
    'allocate-balanced',
    o.firstAsk <= o.limitBudget ? 'order-limit' : 'order-wait',
    'buy-' + o.profitable,
    o.trialPrice > o.optionStrike + o.optionPremium ? 'call-1' : 'call-2',
    'leverage-2',
    o.walletCase === 'secret' ? 'wallet-reject' : 'wallet-test',
  ];
  return legal.find(a => a.id === choices[o.index])?.id ?? legal[0].id;
}
