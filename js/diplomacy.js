/* Relations, treaties, war, tribute and espionage with three rivals. */
(function () {
  'use strict';
  const TB = window.TB;
  const U = TB.util;
  const defs = {
    iron: { name: 'The Iron Dominion', trait: 'Military', relation: 35, strength: 170, growth: 2.2 },
    golden: { name: 'The Golden Republic', trait: 'Economy', relation: 55, strength: 120, growth: 1.2 },
    north: { name: 'The Northern Clans', trait: 'Expansion', relation: 45, strength: 140, growth: 1.6 }
  };
  const no = (message) => ({ ok: false, message });
  const yes = (message) => ({ ok: true, message });
  const log = (title, text) => TB.bus.emit('chronicle:add', { title, text });

  TB.diplomacy = {
    defs,
    init(s) {
      Object.entries(defs).forEach(([id, d]) => {
        if (!s.rivals[id]) s.rivals[id] = { relation: d.relation, strength: d.strength, wealth: 500, treaty: 'none', atWar: false, truce: 0, intel: 0, warning: false };
      });
    },
    actions: {
      gift(s, { id }) {
        if (s.monthly['gift_' + id]) return no('One gift a month is enough.');
        if (s.rivals[id].atWar) return no('They will not accept gifts during war.');
        if (!U.canPay(s, { gold: 150 })) return no('A worthy gift costs 150 gold.');
        U.pay(s, { gold: 150 }); s.monthly['gift_' + id] = true;
        U.apply(s, { rel: { [id]: 8 } });
        return yes('Your gift was received well.');
      },
      trade(s, { id }) {
        const r = s.rivals[id];
        if (r.atWar || r.treaty !== 'none') return no('A trade pact is not possible now.');
        if (r.relation < 50) return no('Relations must reach 50.');
        r.treaty = 'trade';
        log('A Trade Pact', 'Merchants now travel freely between Eldoria and ' + defs[id].name + '.');
        return yes('Trade pact signed.');
      },
      alliance(s, { id }) {
        const r = s.rivals[id];
        if (r.atWar || r.treaty === 'alliance') return no('An alliance is not possible now.');
        if (r.relation < 70 || s.reputation < 55) return no('Needs relations 70 and reputation 55.');
        r.treaty = 'alliance'; U.apply(s, { reputation: 6, stability: 4 });
        log('An Alliance', 'Eldoria and ' + defs[id].name + ' swore to stand together.');
        return yes('Alliance formed!');
      },
      peace(s, { id }) {
        const r = s.rivals[id];
        if (!r.atWar) return no('You are not at war.');
        if (!U.canPay(s, { gold: 300 })) return no('Peace costs 300 gold.');
        U.pay(s, { gold: 300 }); r.atWar = false; r.warning = false; r.truce = s.turn + 8;
        r.relation = Math.max(r.relation, 35); U.apply(s, { reputation: 3 });
        log('Peace', 'War with ' + defs[id].name + ' ended in a truce.');
        return yes('A truce holds for eight months.');
      },
      war(s, { id }) {
        const r = s.rivals[id];
        if (r.atWar) return no('You are already at war.');
        if (r.truce >= s.turn) return no('The truce has not expired.');
        if (r.treaty !== 'none') U.apply(s, { reputation: -10 });
        r.atWar = true; r.treaty = 'none'; r.relation = Math.min(r.relation, 15);
        s.stats.wars = (s.stats.wars || 0) + 1;
        U.apply(s, { happiness: -5 });
        log('War Declared', 'The crown declared war on ' + defs[id].name + '.');
        return yes('War is declared.');
      },
      tribute(s, { id }) {
        const r = s.rivals[id];
        if (s.monthly['tribute_' + id]) return no('You have already made demands this month.');
        s.monthly['tribute_' + id] = true;
        if (TB.military.power(s) < r.strength * 1.3 || r.wealth < 200) {
          U.apply(s, { rel: { [id]: -15 } });
          return yes('They laughed at your demand. Relations worsened.');
        }
        r.wealth -= 200; U.apply(s, { gold: 200, reputation: -4, rel: { [id]: -20 } });
        return yes('They paid 200 gold in tribute.');
      },
      spy(s, { id }) {
        if (!U.canPay(s, { gold: 100 })) return no('Spies cost 100 gold.');
        if (s.monthly['spy_' + id]) return no('Your spies are still away.');
        U.pay(s, { gold: 100 }); s.monthly['spy_' + id] = true;
        if (U.random(s) < 0.7) {
          const r = s.rivals[id];
          r.intel = s.turn + 6;
          r.strength = Math.max(60, r.strength - 8);
          return yes('Spies report their strength and sabotaged their stores.');
        }
        U.apply(s, { rel: { [id]: -15 }, reputation: -3 });
        return yes('Your spy was caught.');
      }
    },
    render(root, s) {
      root.innerHTML = '<div class="card-grid">' + Object.entries(defs).map(([id, d]) => {
        const r = s.rivals[id];
        const state = r.atWar ? 'At war' : r.treaty === 'alliance' ? 'Ally' : r.treaty === 'trade' ? 'Trading' : r.truce >= s.turn ? 'Truce' : r.relation < 35 ? 'Rival' : 'No treaty';
        const act = (label, verb, off) => TB.ui.act(label, 'diplomacy.' + verb, id, off);
        return '<article class="card building-card"><h3>' + d.name + '</h3><p class="muted">' + d.trait + ' power · <span class="badge">' + state + '</span></p>' +
          '<div class="row"><span>Relations</span><b>' + Math.round(r.relation) + ' / 100</b></div><div class="progress' + (r.relation < 35 ? ' low' : '') + '"><i style="width:' + r.relation + '%"></i></div>' +
          '<div class="row"><span>Strength</span><b>' + (r.intel >= s.turn ? Math.round(r.strength) : 'Unknown (send spies)') + '</b></div>' +
          (r.warning ? '<p class="bad">Their armies are massing on your border.</p>' : '') +
          (r.atWar ? act('Sue for peace (300 gold)', 'peace') :
            act('Send gift (150)', 'gift') + act('Trade pact (relations 50)', 'trade', r.treaty !== 'none' || r.relation < 50) +
            act('Alliance (relations 70)', 'alliance', r.treaty === 'alliance' || r.relation < 70) + act('Demand tribute', 'tribute') + act('Declare war', 'war', r.truce >= s.turn)) +
          act('Spy (100)', 'spy') + '</article>';
      }).join('') + '</div>';
    }
  };
})();
