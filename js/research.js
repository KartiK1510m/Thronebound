/* Six technologies. One project at a time, three months each. */
(function () {
  'use strict';
  const TB = window.TB;
  const U = TB.util;
  const defs = {
    farming: { name: 'Advanced Farming', cost: { gold: 200 }, need: { library: 1 }, benefit: '+35% food production' },
    forging: { name: 'Iron Forging', cost: { gold: 250, iron: 80 }, need: { library: 1, blacksmith: 1 }, benefit: '+50% iron and one extra weapon tier' },
    tactics: { name: 'Military Tactics', cost: { gold: 300 }, need: { library: 1, barracks: 1 }, benefit: '+15% battle power' },
    trade: { name: 'Trade Routes', cost: { gold: 250 }, need: { library: 1, market: 1 }, benefit: '+30% trade income' },
    medicine: { name: 'Medicine', cost: { gold: 300 }, need: { library: 1, hospital: 1 }, benefit: '+10 health; plagues are milder' },
    architecture: { name: 'Architecture', cost: { gold: 350, stone: 100 }, need: { library: 2 }, benefit: 'Buildings 20% cheaper; Castle beyond level 2' }
  };
  const missing = (s, id) => Object.entries(defs[id].need).filter(([b, l]) => U.lv(s, b) < l).map(([b, l]) => TB.buildings.defs[b].name + ' ' + l);

  TB.research = {
    defs,
    process(s, report) {
      const job = s.research.current;
      if (!job) return;
      job.left -= 1;
      if (job.left > 0) return;
      s.research.completed.push(job.id);
      delete s.research.current;
      report.messages.push({ message: 'Research complete: ' + defs[job.id].name, type: 'success' });
      TB.bus.emit('chronicle:add', { title: defs[job.id].name, text: 'The scholars of Eldoria mastered ' + defs[job.id].name + '.' });
    },
    actions: {
      start(s, { id }) {
        if (s.research.current) return { ok: false, message: 'The scholars are already busy.' };
        if (U.has(s, id) || missing(s, id).length) return { ok: false, message: 'Requirements are not met.' };
        if (!U.canPay(s, defs[id].cost)) return { ok: false, message: 'You need ' + U.costText(defs[id].cost) + '.' };
        U.pay(s, defs[id].cost);
        s.research.current = { id, left: 3 };
        return { ok: true, message: defs[id].name + ' will take three months.' };
      }
    },
    html(s) {
      const job = s.research.current;
      return '<div class="card-grid">' + Object.entries(defs).map(([id, t]) => {
        const need = missing(s, id);
        let foot;
        if (U.has(s, id)) foot = '<p class="good">Mastered</p>';
        else if (job && job.id === id) foot = '<p>' + job.left + ' months remaining</p>';
        else if (need.length) foot = '<p class="muted">Requires ' + need.join(', ') + '</p>';
        else foot = TB.ui.act('Research', 'research.start', id, !!job || !U.canPay(s, t.cost));
        return '<article class="card building-card"><h3>' + t.name + '</h3><p>' + t.benefit + '</p><div class="cost">Cost: ' + U.costText(t.cost) + '</div>' + foot + '</article>';
      }).join('') + '</div>';
    }
  };
})();
