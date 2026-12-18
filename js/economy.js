/* Taxes, production, trade, upkeep, debt and market actions. */
(function () {
  'use strict';
  const TB = window.TB;
  const U = TB.util;
  const TAX = { low: 0.12, normal: 0.2, high: 0.3 };
  const PRICE = { food: 1.2, wood: 1.5, stone: 2, iron: 3 };
  const YIELD = { food: { food: 60 }, wood: { wood: 25 }, stone: { stone: 18 }, iron: { iron: 14 }, gold: { gold: 45 }, rare: { gold: 60, iron: 10 } };
  const SEASON = [0.75, 0.75, 1, 1, 1, 1.2, 1.2, 1.25, 1.2, 1, 1, 0.75];

  /* One month of income and costs. Used for both the forecast and the turn. */
  function ledger(s) {
    const lv = (id) => U.lv(s, id);
    const gold = { taxes: Math.round(s.people.population * TAX[s.taxRate] * (0.65 + s.people.loyalty / 200)), trade: lv('market') * 40 + lv('port') * 70, lands: 0 };
    const out = { food: 80 + lv('farm') * 60, wood: 15, stone: 8, iron: 3 + lv('blacksmith') * 6 };
    const gain = (id, share) => Object.entries(YIELD[TB.territories.defs[id].resource]).forEach(([k, v]) => {
      if (k === 'gold') gold.lands += v * share; else out[k] += v * share;
    });
    U.owned(s).filter((id) => id !== 'eldoria').forEach((id) => gain(id, 1));
    U.pacts(s).forEach((id) => gain(id, 0.5));
    Object.entries(s.rivals).forEach(([id, r]) => { if (r.treaty !== 'none') gold.trade += id === 'golden' ? 45 : 30; });
    if (U.has(s, 'trade')) gold.trade = Math.round(gold.trade * 1.3);
    if (U.has(s, 'farming')) out.food *= 1.35;
    if (U.has(s, 'forging')) out.iron *= 1.5;
    out.food *= SEASON[s.month];
    Object.keys(out).forEach((k) => { out[k] = Math.round(out[k]); });
    const costs = {
      buildings: Object.entries(s.buildings).reduce((n, [id, l]) => n + TB.buildings.defs[id].upkeep * l, 0),
      army: Math.round(s.army.infantry * 0.3 + s.army.archers * 0.4 + s.army.cavalry),
      interest: Math.ceil(s.debt * 0.04)
    };
    const income = Math.round(gold.taxes + gold.trade + gold.lands);
    const expense = costs.buildings + costs.army + costs.interest;
    return { gold, costs, out, income, expense, net: income - expense, eaten: Math.round(s.people.population * 0.2) };
  }

  TB.economy = {
    PRICE, ledger,
    process(s, report) {
      const l = ledger(s);
      Object.entries(l.out).forEach(([k, v]) => { s.resources[k] += v; });
      s.flags.unpaid = s.resources.gold + l.net < 0;
      U.apply(s, { gold: l.net });
      if (s.flags.unpaid) report.messages.push({ message: 'The treasury cannot pay its bills. Debt has risen.', type: 'warn' });
      s.flags.highTaxMonths = s.taxRate === 'high' ? (s.flags.highTaxMonths || 0) + 1 : 0;
      if (s.flags.highTaxMonths === 4) {
        TB.events.remember(s, { title: 'Heavy Taxation', choice: 'Kept taxes high for four months', factions: ['Commons'], immediate: 'Fuller treasury, sullen people', key: 'taxRevolt', delay: 4 });
        report.messages.push({ message: 'Tax collectors report angry crowds. Lower taxes before it is too late.', type: 'warn' });
      }
    },
    actions: {
      tax(s, { id }) {
        if (!TAX[id] || id === s.taxRate) return { ok: false };
        s.taxRate = id;
        return { ok: true, message: 'Taxes set to ' + id + '.' };
      },
      buy(s, { id }) {
        const cost = { gold: Math.round(PRICE[id] * 100) };
        if (!U.canPay(s, cost)) return { ok: false, message: 'Not enough gold.' };
        U.pay(s, cost); s.resources[id] += 100;
        return { ok: true, message: 'Bought 100 ' + id + '.' };
      },
      sell(s, { id }) {
        if (s.resources[id] < 100) return { ok: false, message: 'Not enough ' + id + ' to sell.' };
        s.resources[id] -= 100; s.resources.gold += Math.round(PRICE[id] * 50);
        return { ok: true, message: 'Sold 100 ' + id + '.' };
      },
      borrow(s) {
        if (s.debt >= 1500) return { ok: false, message: 'No lender will extend more credit.' };
        s.debt += 550; s.resources.gold += 500;
        return { ok: true, message: 'Borrowed 500 gold. You owe 550, plus interest each month.' };
      },
      repay(s) {
        const n = Math.min(s.debt, s.resources.gold, 500);
        if (!n) return { ok: false, message: 'Nothing can be repaid.' };
        s.debt -= n; s.resources.gold -= n;
        return { ok: true, message: 'Repaid ' + n + ' gold.' };
      }
    }
  };
})();
