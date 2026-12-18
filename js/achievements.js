/* Seven achievements. */
(function () {
  'use strict';
  const TB = window.TB;
  const U = TB.util;
  const count = (s, test) => Object.values(s.rivals).filter(test).length;
  const LIST = [
    ['peacemaker', 'The Peacemaker', 'Hold two alliances at once', (s) => count(s, (r) => r.treaty === 'alliance') >= 2],
    ['golden', 'Golden Crown', 'Hold 5,000 gold', (s) => s.resources.gold >= 5000],
    ['people', 'People’s King', 'Keep happiness at 75 or more for six months', (s) => (s.stats.happyMonths || 0) >= 6],
    ['conqueror', 'The Conqueror', 'Win six conquests', (s) => (s.stats.conquests || 0) >= 6],
    ['survivor', 'The Survivor', 'Rule for five years', (s) => s.turn > 60],
    ['builder', 'Master Builder', 'Raise 18 building levels', (s) => TB.buildings.total(s) >= 18],
    ['merchant', 'Merchant Emperor', 'Earn 200 trade gold in a month', (s) => TB.economy.ledger(s).gold.trade >= 200]
  ];
  function check(s) {
    LIST.forEach(([id, name, , test]) => {
      if (s.achievements.includes(id) || !test(s)) return;
      s.achievements.push(id);
      U.apply(s, { gold: 100, reputation: 3 });
      s.stats.xp = (s.stats.xp || 0) + 50;
      TB.bus.emit('notify', { message: 'Achievement: ' + name, type: 'success' });
      TB.bus.emit('chronicle:add', { title: name, text: 'The bards gave the crown a new honour.' });
    });
  }
  TB.achievements = {
    check,
    process(s) {
      s.stats.happyMonths = s.people.happiness >= 75 ? (s.stats.happyMonths || 0) + 1 : 0;
      check(s);
    },
    html: (s) => '<div class="card-grid">' + LIST.map(([id, name, how]) =>
      '<article class="card"><h3>' + name + '</h3><p>' + how + '</p><span class="' + (s.achievements.includes(id) ? 'good">Earned' : 'muted">Locked') + '</span></article>').join('') + '</div>'
  };
})();
