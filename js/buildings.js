/* Ten buildings. Effects are read by level from economy, population and military. */
(function () {
  'use strict';
  const TB = window.TB;
  const U = TB.util;
  const d = (name, max, gold, wood, stone, iron, upkeep, benefit) => ({ name, max, cost: { gold, wood, stone, iron }, upkeep, benefit });
  const defs = {
    farm: d('Farm', 5, 150, 60, 0, 0, 4, '+60 food a month and more jobs, per farm'),
    market: d('Market', 3, 200, 80, 20, 0, 6, '+40 trade gold a month per level'),
    barracks: d('Barracks', 3, 180, 60, 60, 0, 8, '+150 army capacity and faster recruiting per level'),
    blacksmith: d('Blacksmith', 3, 220, 60, 40, 30, 8, '+6 iron a month and better weapons per level'),
    hospital: d('Hospital', 3, 250, 80, 60, 0, 10, 'Raises health; softens plague'),
    church: d('Church', 3, 200, 60, 80, 0, 6, '+4 happiness and +3 loyalty per level'),
    watchtower: d('Watchtower', 3, 120, 80, 40, 0, 4, 'Less crime, +20 defence per level'),
    castle: d('Castle', 5, 300, 80, 150, 10, 8, '+30 defence and room for 300 more people per level'),
    library: d('Library', 2, 200, 100, 60, 0, 8, 'Unlocks research and raises education'),
    port: d('Port', 2, 400, 200, 80, 20, 14, '+70 sea trade gold a month per level')
  };

  function cost(s, id) {
    const scale = (1 + U.lv(s, id) * 0.6) * (U.has(s, 'architecture') ? 0.8 : 1);
    const out = {};
    Object.entries(defs[id].cost).forEach(([k, v]) => { if (v) out[k] = Math.round(v * scale); });
    return out;
  }

  /* Returns the unmet requirement, or null. */
  function requirement(s, id) {
    const level = U.lv(s, id);
    if (level >= defs[id].max) return 'Fully developed';
    if (id === 'blacksmith' && !U.lv(s, 'barracks')) return 'Requires a Barracks';
    if (id === 'port') {
      if (!U.lv(s, 'market')) return 'Requires a Market';
      if (!['westport', 'saltmarsh', 'goldhaven'].some((t) => s.territories[t].owner === 'player' || s.territories[t].pact)) return 'Requires Westport, Saltmarsh or Goldhaven';
    }
    if (id === 'castle' && level >= 2 && !U.has(s, 'architecture')) return 'Requires Architecture research';
    return null;
  }

  TB.buildings = {
    defs, cost, requirement,
    total: (s) => Object.values(s.buildings).reduce((a, b) => a + b, 0),
    actions: {
      build(s, { id }) {
        const need = requirement(s, id);
        if (need) return { ok: false, message: need };
        const price = cost(s, id);
        if (!U.canPay(s, price)) return { ok: false, message: 'You need ' + U.costText(price) + '.' };
        U.pay(s, price);
        s.buildings[id] = U.lv(s, id) + 1;
        if (s.buildings[id] === 1) TB.bus.emit('chronicle:add', { title: 'A New ' + defs[id].name, text: 'Masons finished the first ' + defs[id].name.toLowerCase() + ' of this reign.' });
        TB.bus.emit('sound', 'build');
        return { ok: true, message: defs[id].name + ' is now level ' + s.buildings[id] + '.' };
      }
    },
    render(root, s) {
      const tab = TB.ui.tab('buildings', [['build', 'Buildings'], ['research', 'Research']]);
      if (tab.active === 'research') { root.innerHTML = tab.html + TB.research.html(s); return; }
      root.innerHTML = tab.html + '<div class="card-grid">' + Object.entries(defs).map(([id, b]) => {
        const level = U.lv(s, id);
        const need = requirement(s, id);
        const price = cost(s, id);
        return '<article class="card building-card"><h3>' + b.name + ' <span class="badge">' + (level ? 'Level ' + level : 'Not built') + '</span></h3><p>' + b.benefit + '</p>' +
          '<div class="cost"><span>Upkeep ' + b.upkeep + ' gold/level</span>' + (need === 'Fully developed' ? '' : '<span>Cost: ' + U.costText(price) + '</span>') + '</div>' +
          (need ? '<p class="muted">' + need + '</p>' : TB.ui.act(level ? (id === 'farm' ? 'Add a Farm' : 'Upgrade') : 'Build', 'buildings.build', id, !U.canPay(s, price))) + '</article>';
      }).join('') + '</div>';
    }
  };
})();
