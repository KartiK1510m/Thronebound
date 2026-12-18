/* Royal Council events and the Crown's Burden (remembered decisions). */
(function () {
  'use strict';
  const TB = window.TB;
  const U = TB.util;
  const DECISION_LIMIT = 150;
  /* choice: [label, effects, later?]  later: [consequence, months, chance] */
  const E = (id, title, text, choices, when, weight) => ({ id, title, text, choices, when, weight: weight || 1 });
  const EVENTS = [
    E('famine', 'The Northern Famine', 'A northern village is starving.', [
      ['Send royal grain', { food: -100, happiness: 8, loyalty: 6 }, ['villageSoldiers', 10, 0.9]],
      ['Buy food from merchants', { gold: -150, food: 80, happiness: 3 }],
      ['Ignore the villagers', { happiness: -9, stability: -7, loyalty: -5 }, ['villageRevolt', 6, 0.5]]]),
    E('plague', 'Plague Outbreak', 'Fever spreads through the lower town.', [
      ['Pay healers and quarantine', { gold: -200, health: -4, happiness: -2 }],
      ['Close the gates only', { health: -10, population: -15, happiness: -4 }],
      ['Trust in prayer', { health: -18, population: -35, loyalty: -4 }, ['plagueReturns', 8, 0.6]]], (s) => s.turn > 8),
    E('merchant', 'A Merchant Arrives', 'A far-travelled trader offers his cargo.', [
      ['Buy iron and stone', { gold: -180, iron: 70, stone: 60 }],
      ['Grant him a charter', { gold: 60, loyalty: -2 }, ['merchantReturns', 9, 0.85]],
      ['Send him away', {}]]),
    E('betrayal', 'A Noble Betrayal', 'Letters show Lord Varric plotting with foreigners.', [
      ['Execute him publicly', { stability: 6, loyalty: -8, reputation: -5 }],
      ['Buy his loyalty', { gold: -250, stability: 3 }, ['nobleDemands', 12, 0.8]],
      ['Banish him', { stability: -3, reputation: 2 }, ['exileReturns', 14, 0.6]]], (s) => s.turn > 10),
    E('invasion', 'Raiders at the Frontier', 'A war band crosses into your lands.', [
      ['March out to meet them', { infantry: -8, morale: 5, reputation: 4, happiness: 3 }],
      ['Pay them to leave', { gold: -200, reputation: -4 }, ['raidersReturn', 7, 0.7]],
      ['Hide behind the walls', { food: -90, happiness: -7, stability: -4 }]], (s) => s.turn > 9),
    E('goldmine', 'Gold in the Hills', 'Shepherds have found a gleaming seam.', [
      ['Mine it for the crown', { gold: 350, happiness: -3 }],
      ['Let the villagers share it', { gold: 120, happiness: 8, loyalty: 5 }],
      ['Sell the rights to the Republic', { gold: 260, rel: { golden: 10 } }]], null, 0.6),
    E('bandits', 'Bandits on the Road', 'Caravans are being robbed.', [
      ['Send soldiers', { infantry: -5, gold: 80, crime: -8, happiness: 3 }],
      ['Hire bounty hunters', { gold: -120, crime: -6 }],
      ['Ignore it', { gold: -90, crime: 8, happiness: -4 }]]),
    E('wedding', 'A Royal Wedding', 'Your council proposes a marriage.', [
      ['Wed a Republic heiress', { gold: 200, happiness: 5, rel: { golden: 20, iron: -8 } }],
      ['Wed a Clan chief’s daughter', { happiness: 5, rel: { north: 22, iron: -8 } }],
      ['Wed a local noble', { loyalty: 8, stability: 5 }, ['nobleDemands', 16, 0.5]]], (s) => s.turn > 14, 0.7),
    E('drought', 'Drought', 'No rain has fallen in weeks.', [
      ['Dig new wells', { gold: -140, wood: -40, food: -30 }],
      ['Ration food', { happiness: -8, food: -30 }],
      ['Wait for rain', { food: -150, health: -5 }]], (s) => s.month >= 4 && s.month <= 8),
    E('festival', 'A Public Festival', 'The people ask for a feast day.', [
      ['Hold a grand festival', { gold: -150, food: -80, happiness: 12, loyalty: 4 }],
      ['A modest gathering', { gold: -50, happiness: 4 }],
      ['There is work to do', { happiness: -5 }]]),
    E('religion', 'Religious Unrest', 'Two sects quarrel in the streets.', [
      ['Back the old church', { loyalty: 5, stability: -3 }, ['churchFavor', 9, 0.8]],
      ['Declare tolerance', { stability: -2, reputation: 6, happiness: 2 }],
      ['Disperse them by force', { stability: 4, happiness: -8, reputation: -5 }]], (s) => s.turn > 6),
    E('tradeoffer', 'A Trade Opportunity', 'The Republic wants timber in quantity.', [
      ['Sell at a fair price', { wood: -100, gold: 220, rel: { golden: 8 } }],
      ['Demand a high price', { wood: -100, gold: 300, rel: { golden: -8 } }],
      ['Keep the timber', {}]], (s) => !s.rivals.golden.atWar),
    E('landpetition', 'A Noble Seeks Land', 'Sir Aldric asks for an estate as reward.', [
      ['Grant the land', { gold: 100, loyalty: 4, stability: 3 }, ['nobleDemands', 10, 0.85]],
      ['Offer coin instead', { gold: -150 }],
      ['Refuse him', { loyalty: -6, stability: -2 }]]),
    E('captive', 'The Captive Lord', 'A rival commander kneels in your hall.', [
      ['Spare and release him', { reputation: 8, gold: 50 }, ['sparedRuler', 10, 1]],
      ['Ransom him', { gold: 300, reputation: -2 }],
      ['Execute him', { reputation: -10, morale: 8, stability: 2 }]], (s) => !!s.flags.prisoner, 8),
    E('collectors', 'Cruel Tax Collectors', 'Your collectors are beating debtors.', [
      ['Punish the collectors', { gold: -80, loyalty: 6, happiness: 4 }],
      ['Look away', { gold: 120, happiness: -9, loyalty: -6 }, ['villageRevolt', 5, 0.6]],
      ['Forgive the debts', { gold: -180, happiness: 9, reputation: 3 }]], (s) => s.taxRate === 'high', 3),
    E('fire', 'Fire in the Village', 'Homes burned in the night.', [
      ['Rebuild them', { wood: -80, gold: -60, happiness: 6, loyalty: 4 }, ['villageSoldiers', 12, 0.6]],
      ['Send food only', { food: -50, happiness: 1 }],
      ['Do nothing', { population: -10, happiness: -7 }]]),
    E('refugees', 'Refugees at the Gate', 'Families flee a distant war.', [
      ['Welcome them', { population: 60, food: -80, reputation: 6, crime: 3 }, ['refugeeCraftsmen', 8, 0.8]],
      ['Take the able-bodied', { population: 25, infantry: 8, reputation: -2 }],
      ['Turn them away', { reputation: -7, happiness: -2 }]]),
    E('ironvein', 'An Old Iron Vein', 'Miners could reopen a flooded shaft.', [
      ['Fund the works', { gold: -120, iron: 120 }],
      ['Work it cheaply', { iron: 70, health: -6, happiness: -3 }],
      ['Leave it sealed', {}]]),
    E('harvest', 'A Bountiful Harvest', 'The fields overflow.', [
      ['Fill the granaries', { food: 160 }],
      ['Sell the surplus', { gold: 180, food: 30 }],
      ['Share it with the people', { food: 60, happiness: 9 }]], (s) => s.month >= 7 && s.month <= 9),
    E('scholar', 'A Wandering Scholar', 'She asks for a patron.', [
      ['Become her patron', { gold: -130, education: 4 }, ['scholarGift', 7, 0.9]],
      ['Let her teach for bread', { food: -30, happiness: 2 }],
      ['Refuse', {}]]),
    E('mercenaries', 'Sellswords for Hire', 'A company offers its spears.', [
      ['Hire them', { gold: -220, infantry: 30 }, ['mercsDesert', 8, 0.5]],
      ['Hire a few', { gold: -100, infantry: 12 }],
      ['Decline', {}]]),
    E('foreignspy', 'A Spy Is Caught', 'He carries a Dominion seal.', [
      ['Send him back as a warning', { morale: 4, rel: { iron: -6 } }],
      ['Turn him to our service', { gold: -90, rel: { iron: -2 }, stability: 3 }],
      ['Return him with apologies', { rel: { iron: 12 }, reputation: -3 }]], (s) => s.turn > 7),
    E('dragon', 'Smoke over Dragon’s Pass', 'Travellers swear something ancient stirs.', [
      ['Send scouts', { gold: -60, iron: 40, morale: 4 }],
      ['Hold a vigil', { food: -30, loyalty: 4, happiness: 2 }],
      ['Dismiss the tale', { stability: -3 }]], (s) => s.era >= 2, 0.7),
    E('veterans', 'The Veterans Return', 'Old soldiers ask for pensions.', [
      ['Pay the pensions', { gold: -160, morale: 10, loyalty: 4 }],
      ['Give them farmland', { food: 40, happiness: 3, morale: 5 }],
      ['Refuse', { morale: -12, crime: 6 }]], (s) => (s.stats.conquests || 0) > 0),
    E('bridge', 'The Bridge Collapses', 'The market road is cut.', [
      ['Build in stone', { stone: -80, gold: -60, reputation: 3 }],
      ['Patch it with timber', { wood: -50 }, ['bridgeFails', 9, 0.6]],
      ['Let merchants go around', { gold: -100, happiness: -3 }]]),
    E('guild', 'The Guilds Petition', 'Craftsmen want privileges.', [
      ['Grant a charter', { gold: 150, loyalty: 3, crime: -2 }, ['guildPower', 12, 0.6]],
      ['Tax the guilds', { gold: 220, happiness: -6 }],
      ['Refuse', { loyalty: -3 }]], (s) => U.lv(s, 'market') > 0),
    E('heir', 'An Heir Is Born', 'Bells ring across Eldoria.', [
      ['Celebrate across the realm', { gold: -180, happiness: 10, stability: 8 }],
      ['A quiet blessing', { happiness: 4, stability: 4 }],
      ['Name a rival envoy godparent', { stability: 3, rel: { north: 10, golden: 10 } }]], (s) => s.turn > 20 && !s.flags.heir, 0.6),
    E('cattle', 'Sickness in the Herds', 'Cattle are dying in the pastures.', [
      ['Cull the sick herds', { food: -90 }],
      ['Buy healthy stock', { gold: -160 }],
      ['Sell the meat anyway', { gold: 60, health: -12, happiness: -3 }]]),
    E('clans', 'The Clans Send Gifts', 'A chieftain offers furs and friendship.', [
      ['Accept and return the honour', { food: -60, wood: 80, rel: { north: 14 } }],
      ['Accept the gifts', { wood: 60 }],
      ['Refuse them', { rel: { north: -12 } }]], (s) => !s.rivals.north.atWar),
    E('winter', 'A Bitter Winter', 'Snow buries the roads.', [
      ['Open the royal stores', { food: -90, wood: -50, happiness: 6, loyalty: 4 }],
      ['Sell firewood', { wood: -60, gold: 90, happiness: -5 }],
      ['Each to their own', { health: -10, population: -12, happiness: -4 }]], (s) => s.month === 11 || s.month < 2),
    E('mason', 'A Master Mason', 'He would raise monuments to your name.', [
      ['Raise a monument', { gold: -200, stone: -80, reputation: 8, happiness: 4 }],
      ['Repair the roads', { gold: -80, stability: 4 }],
      ['Refuse', {}]], (s) => s.era >= 2),
    /* Follow-ups raised only by earlier decisions */
    E('nobledemand', 'The Noble’s Price', 'The lord you favoured now demands a seat of power.', [
      ['Make him chancellor', { loyalty: -6, stability: 4, gold: -100 }, ['exileReturns', 18, 0.5]],
      ['Buy him off again', { gold: -350 }],
      ['Refuse and face his men', { infantry: -15, stability: -8, reputation: 4 }]], () => false)
  ];
  const byId = {};
  EVENTS.forEach((e) => { byId[e.id] = e; });

  /* Delayed consequences: fx applies at once, event raises a new council matter. */
  const later = {
    villageSoldiers: { text: 'The village you helped sends its sons to serve you.', fx: { infantry: 20, loyalty: 5 } },
    villageRevolt: { text: 'Those you wronged have risen in anger.', fx: { stability: -10, gold: -100, crime: 8 } },
    taxRevolt: { text: 'Heavy taxation has boiled over into revolt.', fx: { stability: -15, happiness: -8, gold: -200 }, only: (s) => s.taxRate === 'high', spared: 'Lower taxes calmed the anger before it broke.' },
    plagueReturns: { text: 'The plague you left unchecked returns.', fx: { health: -15, population: -40 } },
    merchantReturns: { text: 'The chartered merchant returns with profits for the crown.', fx: { gold: 300 } },
    nobleDemands: { text: 'A favoured noble comes to collect.', event: 'nobledemand' },
    exileReturns: { text: 'A scorned lord returns with hired blades.', fx: { infantry: -12, stability: -9, gold: -120 } },
    raidersReturn: { text: 'The raiders you paid are back for more.', fx: { gold: -180, food: -80, happiness: -4 } },
    churchFavor: { text: 'The grateful church rallies the faithful behind you.', fx: { loyalty: 10, stability: 6 } },
    sparedRuler: { text: 'The lord you spared repays you.', spared: true },
    refugeeCraftsmen: { text: 'The refugees you welcomed prove fine craftsmen.', fx: { gold: 180, wood: 80, happiness: 4 } },
    scholarGift: { text: 'Your scholar presents a discovery.', fx: { food: 120, health: 6, education: 5 } },
    mercsDesert: { text: 'The sellswords vanish in the night with your silver.', fx: { infantry: -25, gold: -80 } },
    bridgeFails: { text: 'The timber bridge gives way again.', fx: { gold: -150, happiness: -4 } },
    guildPower: { text: 'The guilds flex their new power and withhold dues.', fx: { gold: -200, stability: -4 } }
  };

  function remember(s, d) {
    s.decisions.push({
      id: s.decisions.length ? s.decisions[s.decisions.length - 1].id + 1 : 1,
      turn: s.turn, title: d.title, choice: d.choice, factions: d.factions, immediate: d.immediate,
      delayed: d.key ? { key: d.key, due: s.turn + d.delay, chance: d.chance === undefined ? 1 : d.chance, rival: d.rival || null } : null,
      resolved: d.key ? null : 'Settled'
    });
    if (s.decisions.length > DECISION_LIMIT) s.decisions.shift();
  }

  function queue(s, e) {
    s.events.pending.push({
      id: e.id, title: e.title, text: e.text, mandatory: true,
      choices: e.choices.map(([label, fx], i) => ({ id: String(i), label, hint: U.describe(fx), affordable: true }))
    });
    s.events.cooldowns[e.id] = s.turn;
    TB.bus.emit('sound', 'alert');
  }

  const affordable = (s, fx) => !(fx.gold < 0) || s.resources.gold >= -fx.gold;

  function resolve(s, d, report) {
    const c = later[d.delayed.key];
    if (U.random(s) > d.delayed.chance || (c.only && !c.only(s))) {
      d.resolved = typeof c.spared === 'string' ? c.spared : 'Nothing came of it';
      return;
    }
    let text = c.text;
    let good = true;
    if (d.delayed.key === 'sparedRuler') {
      const r = s.rivals[d.delayed.rival || 'north'];
      good = s.reputation >= 45;
      text = good ? 'The lord you spared speaks for you, warming relations.' : 'The lord you spared betrays you to your enemies.';
      r.relation = U.clamp(r.relation + (good ? 25 : -25));
    } else if (c.event) queue(s, byId[c.event]);
    else {
      U.apply(s, c.fx);
      good = Object.values(c.fx)[0] > 0;
    }
    d.resolved = text;
    report.messages.push({ message: 'Your past returns: ' + text, type: good ? 'success' : 'warn' });
    TB.bus.emit('chronicle:add', { title: 'The Crown’s Burden', text: text + ' (From "' + d.title + '", turn ' + d.turn + '.)' });
  }

  TB.events = {
    remember, affordable, count: EVENTS.length,
    effects: (id, i) => byId[id].choices[i][1],
    process(s, report) {
      s.decisions.filter((d) => d.delayed && !d.resolved && d.delayed.due <= s.turn).forEach((d) => resolve(s, d, report));
      if (s.events.pending.length || s.turn < 2) return;
      if (s.turn === 2) { queue(s, byId.famine); return; }
      if (U.random(s) > 0.55) return;
      const open = EVENTS.filter((e) => (!e.when || e.when(s)) && s.turn - (s.events.cooldowns[e.id] || -99) >= 18);
      let roll = U.random(s) * open.reduce((n, e) => n + e.weight, 0);
      const pick = open.find((e) => (roll -= e.weight) <= 0);
      if (pick) queue(s, pick);
    },
    actions: {
      choose(s, { event, choice }) {
        const pending = s.events.pending[0];
        const def = pending && pending.id === event && byId[event];
        const option = def && def.choices[Number(choice)];
        if (!option) return { ok: false };
        const [label, fx, after] = option;
        if (!affordable(s, fx)) return { ok: false, message: 'You cannot afford that.' };
        U.apply(s, fx);
        s.events.pending.shift();
        remember(s, { title: def.title, choice: label, factions: Object.keys(fx.rel || {}).map((r) => TB.diplomacy.defs[r].name), immediate: U.describe(fx),
          key: after && after[0], delay: after && after[1], chance: after && after[2], rival: event === 'captive' ? s.flags.prisoner : null });
        if (event === 'captive') delete s.flags.prisoner;
        if (event === 'heir') s.flags.heir = true;
        TB.bus.emit('chronicle:add', { title: def.title, text: 'The crown chose to ' + label.charAt(0).toLowerCase() + label.slice(1) + '.' });
        return { ok: true, message: U.describe(fx) };
      }
    }
  };
})();
