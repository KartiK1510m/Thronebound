/* Rival behaviour. Attacks are always announced one month ahead. */
(function () {
  'use strict';
  const TB = window.TB;
  const U = TB.util;

  function invade(s, id, report) {
    const r = s.rivals[id];
    const name = TB.diplomacy.defs[id].name;
    const targets = U.owned(s).filter((t) => TB.territories.borders(s, t, id));
    const target = targets.find((t) => t !== 'eldoria') || (targets.length ? 'eldoria' : U.owned(s).find((t) => t !== 'eldoria') || 'eldoria');
    const place = TB.territories.defs[target].name;
    const defence = TB.territories.defencePower(s, target);
    const attack = r.strength * (0.85 + U.random(s) * 0.3);
    if (defence >= attack) {
      TB.military.casualties(s, 0.07);
      r.strength = Math.max(60, r.strength * 0.8);
      U.apply(s, { morale: 8, stability: 3, reputation: 3 });
      report.messages.push({ message: 'Your defenders drove ' + name + ' from ' + place + '!', type: 'success' });
      TB.bus.emit('chronicle:add', { title: 'The Defence of ' + place, text: name + ' attacked and was repelled.' });
    } else {
      TB.military.casualties(s, 0.18);
      r.strength = Math.max(60, r.strength * 0.9);
      if (target === 'eldoria') U.apply(s, { gold: -Math.round(s.resources.gold * 0.3), food: -100, stability: -14, happiness: -8 });
      else { s.territories[target].owner = id; U.apply(s, { stability: -8, happiness: -5 }); }
      report.messages.push({ message: name + (target === 'eldoria' ? ' sacked your capital lands.' : ' seized ' + place + '.'), type: 'warn' });
      TB.bus.emit('chronicle:add', { title: 'The Fall of ' + place, text: name + ' overran the defenders.' });
    }
  }

  function expand(s, id, report) {
    const open = Object.keys(s.territories).filter((t) => s.territories[t].owner === 'neutral' && !s.territories[t].pact &&
      TB.territories.borders(s, t, id) && !TB.territories.borders(s, t, 'player'));
    if (!open.length) return;
    const pick = open[Math.floor(U.random(s) * open.length)];
    s.territories[pick].owner = id;
    s.rivals[id].strength += 10;
    report.messages.push({ message: TB.diplomacy.defs[id].name + ' claimed ' + TB.territories.defs[pick].name + '.' });
  }

  TB.ai = {
    process(s, report) {
      Object.entries(TB.diplomacy.defs).forEach(([id, d]) => {
        const r = s.rivals[id];
        r.strength = Math.min(520, r.strength + d.growth * (1 + (s.era - 1) * 0.25));
        r.wealth = Math.min(2000, r.wealth + (id === 'golden' ? 40 : 20));
        if (!r.atWar) {
          const natural = d.relation + (s.reputation - 50) * 0.5 + (r.treaty === 'alliance' ? 30 : r.treaty === 'trade' ? 15 : 0);
          r.relation += (U.clamp(natural) - r.relation) * 0.04;
        }
        if (id === 'north' && s.turn % 9 === 0) expand(s, id, report);
        if (id === 'golden' && r.treaty === 'none' && !r.atWar && r.relation >= 55 && s.turn % 11 === 0) {
          report.messages.push({ message: 'The Golden Republic hints that it would welcome a trade pact.' });
        }
        const hostile = s.turn > 12 && r.truce < s.turn && r.treaty === 'none' && (r.atWar || (id === 'iron' && r.relation < 25));
        if (r.warning) {
          r.warning = false;
          if (hostile) invade(s, id, report);
        } else if (hostile && U.random(s) < (id === 'iron' ? 0.22 : 0.14)) {
          r.warning = true;
          report.messages.push({ message: d.name + ' is massing troops. Expect an attack next month.', type: 'warn' });
        }
      });
    }
  };
})();
