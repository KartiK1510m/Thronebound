/* Sixteen territories on a 4×4 realm, with conquest, envoys and fortifications. */
(function () {
  'use strict';
  const TB = window.TB;
  const U = TB.util;
  /* [id, name, resource, owner, defence, population, importance, era needed] in row order */
  const ROWS = [
    ['frosthold', 'Frosthold', 'wood', 'north', 230, 600, 'Northern capital', 3],
    ['whitefang', 'Whitefang', 'food', 'north', 160, 350, 'Clan hunting grounds', 2],
    ['dragonpass', "Dragon's Pass", 'rare', 'neutral', 210, 120, 'Guards the old treasure road', 3],
    ['ironpeak', 'Ironpeak', 'iron', 'iron', 300, 700, 'Dominion capital', 3],
    ['pinewatch', 'Pinewatch', 'wood', 'neutral', 95, 250, 'Northern timber', 1],
    ['stonemere', 'Stonemere', 'stone', 'neutral', 85, 280, 'Great quarries', 1],
    ['ravencrag', 'Ravencrag', 'stone', 'iron', 170, 300, 'Dominion frontier fort', 2],
    ['blackforge', 'Blackforge', 'iron', 'iron', 210, 420, 'Weapon foundries', 2],
    ['westport', 'Westport', 'gold', 'neutral', 80, 320, 'Harbour (allows a Port)', 1],
    ['eldoria', 'Eldoria', 'food', 'player', 60, 500, 'Your capital', 1],
    ['greenfields', 'Greenfields', 'food', 'neutral', 70, 360, 'Rich farmland', 1],
    ['sunvale', 'Sunvale', 'food', 'golden', 150, 400, 'Republic granary', 2],
    ['saltmarsh', 'Saltmarsh', 'food', 'neutral', 90, 200, 'Harbour (allows a Port)', 1],
    ['oakshire', 'Oakshire', 'wood', 'neutral', 65, 300, 'Old forest', 1],
    ['amberfield', 'Amberfield', 'gold', 'golden', 160, 380, 'Trade crossroads', 2],
    ['goldhaven', 'Goldhaven', 'gold', 'golden', 240, 800, 'Republic capital', 3]
  ];
  const defs = {};
  ROWS.forEach(([id, name, resource, owner, defence, population, importance, era], i) => {
    defs[id] = { name, resource, owner, defence, population, importance, era, row: Math.floor(i / 4), col: i % 4 };
  });

  const neighbours = (id) => Object.keys(defs).filter((o) => Math.abs(defs[o].row - defs[id].row) + Math.abs(defs[o].col - defs[id].col) === 1);
  const borders = (s, id, owner) => neighbours(id).some((n) => s.territories[n].owner === owner);

  function relationClass(s, id) {
    const t = s.territories[id];
    if (t.owner === 'player') return 'player';
    if (t.owner === 'neutral') return t.pact ? 'friendly' : 'neutral';
    const r = s.rivals[t.owner];
    if (r.treaty === 'alliance') return 'friendly';
    return r.atWar || r.relation < 35 ? 'enemy' : 'neutral';
  }

  function defencePower(s, id) {
    const t = s.territories[id];
    let n = t.defence + U.lv(s, 'watchtower') * 20;
    if (id === 'eldoria') n += U.lv(s, 'castle') * 30;
    const allies = Object.values(s.rivals).filter((r) => r.treaty === 'alliance').length;
    return Math.round(n + TB.military.power(s) * 0.6 + allies * 40);
  }

  function attackBlock(s, id) {
    const t = s.territories[id];
    if (t.owner === 'player') return 'This land is yours.';
    if (!borders(s, id, 'player')) return 'Not on your border.';
    if (s.era < defs[id].era) return 'Requires Era ' + defs[id].era + ': ' + TB.ERAS[defs[id].era - 1] + '.';
    const r = s.rivals[t.owner];
    if (r && r.treaty === 'alliance') return 'You are allied with its ruler.';
    if (r && r.truce >= s.turn) return 'A truce holds until it expires.';
    if (s.monthly.attacked) return 'Your army has already marched this month.';
    if (s.resources.food < 40 || s.resources.gold < 50) return 'A campaign needs 50 gold and 40 food.';
    if (TB.military.headcount(s) < 30) return 'At least 30 soldiers are needed.';
    return null;
  }

  function take(s, id) {
    const t = s.territories[id];
    t.owner = 'player'; t.pact = false;
    t.defence = Math.max(40, Math.round(defs[id].defence * 0.4));
    s.people.population += Math.round(t.population * 0.3);
  }

  TB.territories = {
    defs, neighbours, borders, relationClass, defencePower, attackBlock,
    init(s) {
      if (Object.keys(s.territories).length) return;
      ROWS.forEach(([id]) => { s.territories[id] = { owner: defs[id].owner, defence: defs[id].defence, population: defs[id].population, pact: false }; });
    },
    actions: {
      attack(s, { id }) {
        const block = attackBlock(s, id);
        if (block) return { ok: false, message: block };
        const t = s.territories[id];
        const owner = t.owner;
        U.pay(s, { gold: 50, food: 40 });
        s.monthly.attacked = true;
        const r = s.rivals[owner];
        if (r) { r.atWar = true; r.treaty = 'none'; r.relation = Math.max(0, r.relation - 30); }
        s.stats.wars = (s.stats.wars || 0) + (r ? 1 : 0);
        const result = TB.military.fight(s, t.defence);
        const name = defs[id].name;
        if (!result.won) {
          U.apply(s, { stability: -4, reputation: -2 });
          TB.bus.emit('chronicle:add', { title: 'Defeat at ' + name, text: 'The royal army was thrown back, losing ' + result.lost + ' soldiers.' });
          return { ok: true, message: 'Defeat at ' + name + '. ' + result.lost + ' soldiers lost.' };
        }
        const loot = Math.round(t.population * 0.4);
        take(s, id);
        U.apply(s, { gold: loot, reputation: r ? -4 : -2, stability: 2 });
        s.stats.conquests = (s.stats.conquests || 0) + 1;
        if (r) {
          r.strength = Math.max(60, r.strength - 30);
          TB.events.remember(s, { title: 'Conquest of ' + name, choice: 'Took it by force', factions: [TB.diplomacy.defs[owner].name], immediate: 'New land, lasting grudge', key: null });
          s.flags.prisoner = owner;
        }
        TB.bus.emit('chronicle:add', { title: 'The Taking of ' + name, text: name + ' fell to Eldoria at a cost of ' + result.lost + ' soldiers.' });
        return { ok: true, message: name + ' is yours! ' + result.lost + ' soldiers lost, ' + loot + ' gold taken.' };
      },
      envoy(s, { id }) {
        const t = s.territories[id];
        if (t.owner !== 'neutral' || t.pact) return { ok: false };
        if (!borders(s, id, 'player')) return { ok: false, message: 'Envoys can only reach your neighbours.' };
        if (s.reputation < 50) return { ok: false, message: 'Your reputation must be at least 50.' };
        if (!U.canPay(s, { gold: 200 })) return { ok: false, message: 'Envoys need 200 gold in gifts.' };
        U.pay(s, { gold: 200 }); t.pact = true; U.apply(s, { reputation: 3 });
        TB.bus.emit('chronicle:add', { title: 'Friendship with ' + defs[id].name, text: defs[id].name + ' agreed to trade with the crown.' });
        return { ok: true, message: defs[id].name + ' is now friendly and trades with you.' };
      },
      annex(s, { id }) {
        const t = s.territories[id];
        if (!t.pact || t.owner !== 'neutral' || !borders(s, id, 'player')) return { ok: false, message: 'They are not ready to join you.' };
        if (s.reputation < 60) return { ok: false, message: 'Your reputation must be at least 60.' };
        if (s.era < defs[id].era) return { ok: false, message: 'Requires Era ' + defs[id].era + '.' };
        if (!U.canPay(s, { gold: 500 })) return { ok: false, message: 'A peaceful union needs 500 gold.' };
        U.pay(s, { gold: 500 }); take(s, id);
        TB.bus.emit('chronicle:add', { title: defs[id].name + ' Joins the Realm', text: 'Without a drop of blood, ' + defs[id].name + ' swore loyalty to Eldoria.' });
        return { ok: true, message: defs[id].name + ' joined you peacefully.' };
      },
      fortify(s, { id }) {
        const t = s.territories[id];
        const cost = { gold: 80, stone: 60 };
        if (t.owner !== 'player' || t.defence >= defs[id].defence + 150) return { ok: false, message: 'It cannot be fortified further.' };
        if (!U.canPay(s, cost)) return { ok: false, message: 'You need ' + U.costText(cost) + '.' };
        U.pay(s, cost); t.defence += 25;
        return { ok: true, message: defs[id].name + ' defences raised.' };
      }
    }
  };
})();
