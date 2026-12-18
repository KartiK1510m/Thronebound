/* Recruitment, upgrades and battle arithmetic. */
(function () {
  'use strict';
  const TB = window.TB;
  const U = TB.util;
  const UNITS = {
    infantry: { name: 'Infantry', power: 1, cost: { gold: 40, iron: 3 } },
    archers: { name: 'Archers', power: 1.2, cost: { gold: 60, wood: 10 } },
    cavalry: { name: 'Cavalry', power: 2, cost: { gold: 120, iron: 10, food: 10 } }
  };
  const headcount = (s) => s.army.infantry + s.army.archers + s.army.cavalry;
  const capacity = (s) => 120 + U.lv(s, 'barracks') * 150;
  const draftLimit = (s) => 20 + U.lv(s, 'barracks') * 20;
  const weaponCap = (s) => 1 + U.lv(s, 'blacksmith') + (U.has(s, 'forging') ? 1 : 0);

  function power(s) {
    const a = s.army;
    return Math.round(U.armyStrength(s) * (0.6 + a.morale / 150) * (1 + 0.15 * (a.weapons - 1)) *
      (1 + 0.08 * (a.generalSkill - 1)) * (U.has(s, 'tactics') ? 1.15 : 1));
  }

  /* Each side's power varies by ±15%. Returns the chance the attacker wins. */
  function odds(attack, defence) {
    let wins = 0;
    for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) {
      if (attack * (0.85 + i * 0.3 / 19) > defence * (0.85 + j * 0.3 / 19)) wins++;
    }
    return Math.round(wins / 4);
  }

  function casualties(s, share) {
    let lost = 0;
    Object.keys(UNITS).forEach((k) => { const n = Math.round(s.army[k] * share); s.army[k] -= n; lost += n; });
    return lost;
  }

  function fight(s, defence) {
    const roll = () => 0.85 + U.random(s) * 0.3;
    const attack = power(s) * roll();
    const defend = defence * roll();
    const won = attack > defend;
    const share = won ? Math.min(0.22, 0.05 + 0.15 * (defend / attack)) : Math.min(0.4, 0.18 + 0.15 * (defend / attack - 1));
    const lost = casualties(s, share);
    U.apply(s, { morale: won ? 8 : -15 });
    TB.bus.emit('sound', won ? 'victory' : 'defeat');
    return { won, lost };
  }

  TB.military = {
    UNITS, power, odds, fight, casualties, headcount, capacity, weaponCap,
    process(s, report) {
      s.army.morale += (55 + s.people.happiness * 0.25 - s.army.morale) * 0.15;
      if (s.flags.unpaid) {
        U.apply(s, { morale: -15 });
        casualties(s, 0.08);
        report.messages.push({ message: 'Unpaid soldiers are deserting.', type: 'warn' });
      }
    },
    actions: {
      recruit(s, { id }) {
        const unit = UNITS[id];
        if ((s.monthly.drafted || 0) + 10 > draftLimit(s)) return { ok: false, message: 'No more recruits can be trained this month.' };
        if (headcount(s) + 10 > capacity(s)) return { ok: false, message: 'The army is full. Expand the Barracks.' };
        if (s.people.population < 110) return { ok: false, message: 'Too few people remain to serve.' };
        if (!U.canPay(s, unit.cost)) return { ok: false, message: 'You need ' + U.costText(unit.cost) + '.' };
        U.pay(s, unit.cost);
        s.army[id] += 10; s.people.population -= 10; s.monthly.drafted = (s.monthly.drafted || 0) + 10;
        return { ok: true, message: '10 ' + unit.name.toLowerCase() + ' joined the army.' };
      },
      disband(s, { id }) {
        if (s.army[id] < 10) return { ok: false, message: 'Not enough troops.' };
        s.army[id] -= 10; s.people.population += 10;
        return { ok: true, message: '10 soldiers returned to their homes.' };
      },
      weapons(s) {
        const level = s.army.weapons;
        const cost = { gold: 150 * level, iron: 80 * level };
        if (level >= weaponCap(s)) return { ok: false, message: 'Improve the Blacksmith first.' };
        if (!U.canPay(s, cost)) return { ok: false, message: 'You need ' + U.costText(cost) + '.' };
        U.pay(s, cost); s.army.weapons += 1;
        return { ok: true, message: 'Weapons improved to tier ' + s.army.weapons + '.' };
      },
      train(s) {
        const cost = { gold: 200 * s.army.generalSkill };
        if (s.army.generalSkill >= 5) return { ok: false, message: 'Your general has nothing left to learn.' };
        if (!U.canPay(s, cost)) return { ok: false, message: 'You need ' + U.costText(cost) + '.' };
        U.pay(s, cost); s.army.generalSkill += 1;
        return { ok: true, message: 'Your general is now skill ' + s.army.generalSkill + '.' };
      }
    },
    render(root, s) {
      const a = s.army;
      const defence = TB.territories.defencePower(s, 'eldoria');
      root.innerHTML = '<div class="card stat-row"><div><span>Battle power</span><b>' + power(s) + '</b></div><div><span>Capital defence</span><b>' + defence + '</b></div>' +
        '<div><span>Troops</span><b>' + headcount(s) + ' / ' + capacity(s) + '</b></div><div><span>Morale</span><b>' + Math.round(a.morale) + '</b></div></div>' +
        '<p class="muted">Power = troop strength (infantry 1, archers 1.2, cavalry 2) × morale × weapons × general. Recruits this month: ' + (s.monthly.drafted || 0) + ' / ' + draftLimit(s) + '.</p>' +
        '<div class="card-grid">' + Object.entries(UNITS).map(([id, u]) =>
          '<article class="card building-card"><h3>' + u.name + ' <span class="badge">' + a[id] + '</span></h3><div class="cost">10 cost ' + U.costText(u.cost) + '</div>' +
          TB.ui.act('Recruit 10', 'military.recruit', id, !U.canPay(s, u.cost)) + TB.ui.act('Disband 10', 'military.disband', id, a[id] < 10) + '</article>').join('') +
        '<article class="card building-card"><h3>Weapons <span class="badge">Tier ' + a.weapons + ' / ' + weaponCap(s) + '</span></h3><div class="cost">' + U.costText({ gold: 150 * a.weapons, iron: 80 * a.weapons }) + '</div>' + TB.ui.act('Improve', 'military.weapons', '', a.weapons >= weaponCap(s)) + '</article>' +
        '<article class="card building-card"><h3>General <span class="badge">Skill ' + a.generalSkill + ' / 5</span></h3><div class="cost">' + 200 * a.generalSkill + ' gold</div>' + TB.ui.act('Train', 'military.train', '', a.generalSkill >= 5) + '</article></div>' +
        '<p>To attack or fortify, choose a territory on the World Map.</p>';
    }
  };
})();
