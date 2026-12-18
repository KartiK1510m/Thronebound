/* Food, health, happiness, growth, loyalty, stability and unrest. */
(function () {
  'use strict';
  const TB = window.TB;
  const U = TB.util;
  const toward = (now, target, rate) => now + (U.clamp(target) - now) * rate;

  const foodSecurity = (s) => U.clamp((s.resources.food / (s.people.population * 0.2 * 4 || 1)) * 100);
  const capacity = (s) => 800 + U.lv(s, 'castle') * 300 + (U.owned(s).length - 1) * 250 + U.lv(s, 'farm') * 80;

  /* The reasons behind happiness, shown to the player. */
  function factors(s) {
    const p = s.people;
    return [
      ['Base mood', 55],
      ['Church', U.lv(s, 'church') * 4],
      ['Taxes', { low: 12, normal: 0, high: -15 }[s.taxRate]],
      ['Food stores', Math.round((foodSecurity(s) - 50) * 0.15)],
      ['Health', Math.round((p.health - 70) * 0.2)],
      ['Crime', -Math.round(p.crime * 0.15)],
      ['Unemployment', -Math.round(p.unemployment * 0.2)]
    ];
  }

  function process(s, report) {
    const p = s.people;
    const warn = (message) => report.messages.push({ message, type: 'warn' });
    const eaten = Math.round(p.population * 0.2);
    const starving = s.resources.food < eaten;
    s.resources.food = Math.max(0, s.resources.food - eaten);
    if (starving) {
      p.population = Math.round(p.population * 0.97);
      U.apply(s, { happiness: -10, health: -6, loyalty: -5 });
      warn('Famine! The granaries are empty and people are dying.');
    } else if (foodSecurity(s) < 35) warn('Food stores are low. Build farms or buy grain.');

    const jobs = 450 + U.lv(s, 'farm') * 50 + U.lv(s, 'market') * 40 + U.lv(s, 'port') * 60 + U.owned(s).length * 40;
    p.unemployment = Math.round(U.clamp(8 + ((p.population - jobs) / p.population) * 100, 2, 60));
    p.crime = Math.round(U.clamp(10 + p.unemployment * 0.6 - U.lv(s, 'watchtower') * 6 + Math.max(0, 50 - p.happiness) * 0.4));
    p.education = 20 + U.lv(s, 'library') * 20;
    p.health = toward(p.health, 68 + U.lv(s, 'hospital') * 9 + (U.has(s, 'medicine') ? 10 : 0) - (starving ? 30 : 0), 0.2);
    p.happiness = toward(p.happiness, factors(s).reduce((n, f) => n + f[1], 0), 0.2);
    p.loyalty = toward(p.loyalty, 62 + U.lv(s, 'church') * 3 + (p.happiness - 60) * 0.6 + p.education * 0.05, 0.15);

    const rate = 0.006 * ((p.happiness - 45) / 20) + (p.health - 60) * 0.0001;
    if (!starving) p.population = Math.round(p.population * (1 + Math.max(-0.01, Math.min(0.015, rate))));
    p.population = Math.min(p.population, Math.round(capacity(s)));

    const might = U.clamp((U.armyStrength(s) / (p.population * 0.2)) * 100);
    const wealth = U.clamp(s.resources.gold / 10 - s.debt / 15);
    const target = p.happiness * 0.35 + p.loyalty * 0.25 + foodSecurity(s) * 0.2 + might * 0.1 + wealth * 0.1;
    s.stability = toward(s.stability, target, 0.25);

    if (s.stability < 30) {
      if (!s.flags.unrest) {
        s.flags.unrest = true;
        warn('Unrest is spreading. Raise stability or rebellion may follow next month.');
      } else if (U.random(s) < 0.2 + (30 - s.stability) / 60) {
        U.apply(s, { gold: -Math.round(s.resources.gold * 0.25), population: -Math.round(p.population * 0.05), infantry: -Math.round(s.army.infantry * 0.15), stability: 12, happiness: 4 });
        TB.bus.emit('chronicle:add', { title: 'Rebellion', text: 'The people rose against the crown. Blood and gold were lost restoring order.' });
        s.stats.rebellions = (s.stats.rebellions || 0) + 1;
        warn('Rebellion! Gold, soldiers and lives are lost.');
      }
    } else s.flags.unrest = false;
  }

  TB.population = { process, factors, foodSecurity, capacity };
})();
