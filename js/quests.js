/* Quests, titles and the five eras. Also renders the Quests & Chronicle screen. */
(function () {
  'use strict';
  const TB = window.TB;
  const U = TB.util;
  const Q = (id, title, target, value, reward, xp) => ({ id, title, target, value, reward, xp });
  const allies = (s) => Object.values(s.rivals).filter((r) => r.treaty === 'alliance').length;
  const troops = (s) => TB.military.headcount(s);
  const QUESTS = [
    Q('gold', 'Collect 1,500 gold', 1500, (s) => s.resources.gold, { wood: 100 }, 20),
    Q('farms', 'Build two farms', 2, (s) => U.lv(s, 'farm'), { gold: 150 }, 25),
    Q('happy', 'Reach 75 happiness', 75, (s) => s.people.happiness, { gold: 200 }, 30),
    Q('army', 'Keep 150 soldiers under arms', 150, troops, { iron: 60 }, 30),
    Q('research', 'Research Advanced Farming', 1, (s) => Number(U.has(s, 'farming')), { food: 200 }, 35),
    Q('lands', 'Capture or unite two territories', 2, (s) => U.owned(s).length - 1, { gold: 300 }, 45),
    Q('ally', 'Form an alliance', 1, allies, { gold: 300, stone: 100 }, 45),
    Q('pop', 'Grow to 1,200 people', 1200, (s) => s.people.population, { food: 300 }, 50),
    Q('builder', 'Raise 12 building levels', 12, (s) => TB.buildings.total(s), { stone: 200 }, 50),
    Q('treasury', 'Hold 3,000 gold', 3000, (s) => s.resources.gold, { iron: 120 }, 60),
    Q('empire', 'Rule seven territories', 7, (s) => U.owned(s).length, { gold: 600 }, 80),
    Q('fortress', 'Raise the Castle to level 4', 4, (s) => U.lv(s, 'castle'), { gold: 500 }, 80)
  ];

  const reach = (s) => U.owned(s).length + U.pacts(s).length + allies(s) * 2;
  /* Requirements to enter eras 2–5: [label, current, needed] */
  const ERA_NEEDS = [
    (s) => [['Farms', U.lv(s, 'farm'), 2], ['Stability', s.stability, 55], ['Months ruled', s.turn, 6]],
    (s) => [['Realm reach (lands, friends, allies)', reach(s), 3], ['Population', s.people.population, 650], ['Building levels', TB.buildings.total(s), 6]],
    (s) => [['Realm reach', reach(s), 6], ['Technologies', s.research.completed.length, 2], ['Population', s.people.population, 900]],
    (s) => [['Realm reach', reach(s), 9], ['Castle level', U.lv(s, 'castle'), 3], ['Months ruled', s.turn, 48]]
  ];
  const TITLES = [[0, 'Untested King'], [80, 'King'], [220, 'Great King'], [400, 'High King'], [550, 'Emperor']];

  function check(s) {
    QUESTS.forEach((q) => {
      if (s.quests.done.includes(q.id) || q.value(s) < q.target) return;
      s.quests.done.push(q.id);
      U.apply(s, q.reward);
      s.stats.xp = (s.stats.xp || 0) + q.xp;
      TB.bus.emit('notify', { message: 'Quest complete: ' + q.title + ' (' + U.describe(q.reward) + ')', type: 'success' });
      TB.bus.emit('chronicle:add', { title: 'A Goal Achieved', text: q.title + '.' });
    });
    if (s.era < 5 && ERA_NEEDS[s.era - 1](s).every(([, now, need]) => now >= need)) {
      s.era += 1;
      const name = TB.ERAS[s.era - 1];
      TB.bus.emit('notify', { message: 'A new era: ' + name, type: 'success' });
      TB.bus.emit('chronicle:add', { title: name, text: 'The realm entered a new age.' });
      if (s.era === 5) {
        s.flags.host = s.turn + 8;
        TB.bus.emit('notify', { message: 'The Ashen Host marches! You have eight months. Raise your army and defences.', type: 'warn' });
      }
    }
  }

  const bar = (title, now, need, extra) => '<div class="quest-card"><span>' + title + (extra || '') + '</span><b>' + U.format(Math.min(now, need)) + ' / ' + U.format(need) +
    '</b><div class="progress"><i style="width:' + Math.min(100, (now / need) * 100) + '%"></i></div></div>';

  TB.quests = {
    check,
    process: check,
    title: (s) => TITLES.filter(([xp]) => (s.stats.xp || 0) >= xp).pop()[1],
    current: (s) => QUESTS.filter((q) => !s.quests.done.includes(q.id)),
    render(root, s) {
      const tab = TB.ui.tab('chronicle', [['quests', 'Quests'], ['honours', 'Achievements'], ['chronicle', 'Chronicle'], ['burden', 'Crown’s Burden']]);
      let body;
      if (tab.active === 'honours') body = TB.achievements.html(s);
      else if (tab.active === 'chronicle') body = TB.chronicle.html(s);
      else if (tab.active === 'burden') body = TB.chronicle.burden(s);
      else {
        const open = TB.quests.current(s);
        let era = '<p class="good">The final era has begun.</p>';
        if (s.flags.host) era += '<p class="bad">Ashen Host: strength 450, arrives in ' + Math.max(0, s.flags.host - s.turn) + ' months. Your capital defence: ' + TB.territories.defencePower(s, 'eldoria') + '.</p>';
        if (s.era < 5) era = ERA_NEEDS[s.era - 1](s).map(([l, now, need]) => bar(l, Math.round(now), need)).join('');
        body = '<div class="card-grid"><article class="card"><h3>' + (s.era < 5 ? 'Next era: ' + TB.ERAS[s.era] : TB.ERAS[4]) + '</h3>' + era + '</article>' +
          '<article class="card"><h3>Quests</h3>' + (open.slice(0, 5).map((q) => bar(q.title, Math.floor(q.value(s)), q.target, ' <small class="muted">(' + U.describe(q.reward) + ')</small>')).join('') || '<p>All quests complete.</p>') +
          '<p class="muted">' + s.quests.done.length + ' of ' + QUESTS.length + ' completed. Title: ' + TB.quests.title(s) + '.</p></article></div>';
      }
      root.innerHTML = tab.html + body;
    }
  };
})();
