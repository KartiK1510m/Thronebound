/* Shared namespace, event bus, helpers and the save-safe game state. */
(function () {
  'use strict';
  const TB = window.TB = window.TB || {};

  const listeners = {};
  TB.bus = {
    on(name, fn) { (listeners[name] = listeners[name] || []).push(fn); },
    emit(name, data) { (listeners[name] || []).forEach((fn) => fn(data)); }
  };

  TB.util = {
    clamp: (n, min = 0, max = 100) => Math.min(max, Math.max(min, n)),
    format: (n) => Math.round(n).toLocaleString('en-US'),
    /* Seeded generator: the seed is saved, so reloading cannot reroll luck. */
    random(state) {
      let t = (state.rngSeed = (state.rngSeed + 0x6D2B79F5) | 0);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    has: (s, tech) => s.research.completed.includes(tech),
    lv: (s, id) => s.buildings[id] || 0,
    owned: (s) => Object.keys(s.territories).filter((id) => s.territories[id].owner === 'player'),
    pacts: (s) => Object.keys(s.territories).filter((id) => s.territories[id].pact && s.territories[id].owner === 'neutral'),
    canPay: (s, cost) => Object.entries(cost).every(([k, v]) => s.resources[k] >= v),
    pay(s, cost) { Object.entries(cost).forEach(([k, v]) => { s.resources[k] -= v; }); },
    costText: (cost) => Object.entries(cost).map(([k, v]) => v + ' ' + k).join(', '),
    /* Applies a set of effects, keeping every value inside its limits. */
    apply(s, fx) {
      const clamp = TB.util.clamp;
      Object.entries(fx).forEach(([k, v]) => {
        if (k === 'gold' && s.resources.gold + v < 0) { s.debt -= s.resources.gold + v; s.resources.gold = 0; }
        else if (k in s.resources) s.resources[k] = Math.max(0, s.resources[k] + v);
        else if (k === 'population') s.people.population = Math.max(0, s.people.population + v);
        else if (k in s.people) s.people[k] = clamp(s.people[k] + v);
        else if (k === 'stability' || k === 'reputation') s[k] = clamp(s[k] + v);
        else if (k === 'infantry') s.army.infantry = Math.max(0, s.army.infantry + v);
        else if (k === 'morale') s.army.morale = clamp(s.army.morale + v);
        else if (k === 'rel') Object.entries(v).forEach(([r, n]) => { if (s.rivals[r]) s.rivals[r].relation = clamp(s.rivals[r].relation + n); });
      });
    },
    describe(fx) {
      const names = { iron: 'iron', infantry: 'soldiers', morale: 'army morale' };
      const rivals = { iron: 'Iron Dominion', golden: 'Golden Republic', north: 'Northern Clans' };
      const sign = (n) => (n > 0 ? '+' : '') + n;
      return Object.entries(fx).map(([k, v]) => k === 'rel'
        ? Object.entries(v).map(([r, n]) => sign(n) + ' ' + rivals[r] + ' relations').join(', ')
        : sign(v) + ' ' + (names[k] || k)).join(', ') || 'No immediate cost';
    },
    armyStrength(state) {
      const a = state.army;
      return Math.round(a.infantry + a.archers * 1.2 + a.cavalry * 2);
    }
  };

  TB.MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];

  TB.ERAS = ['The Forgotten Crown', 'The Rising Kingdom', 'Age of Conquest',
    'The Imperial Age', 'The Eternal Throne'];

  /* Opening objectives. quests.js (step 8) replaces this list. */
  TB.OBJECTIVES = [
    { title: 'Collect 1,500 gold', target: 1500, value: (s) => s.resources.gold },
    { title: 'Reach 75 happiness', target: 75, value: (s) => s.people.happiness }
  ];

  TB.createState = function (seed) {
    return {
      version: 1,
      turn: 1, year: 1, month: 0, era: 1,
      kingdomName: 'Eldoria',
      over: null,
      rngSeed: seed === undefined ? Date.now() | 0 : seed,
      resources: { gold: 1000, food: 500, wood: 300, stone: 200, iron: 100 },
      debt: 0,
      taxRate: 'normal',
      people: { population: 500, happiness: 65, health: 80, loyalty: 70, education: 20, crime: 15, unemployment: 12 },
      stability: 70,
      reputation: 50,
      army: { infantry: 60, archers: 20, cavalry: 8, morale: 70, generalSkill: 1, weapons: 1, fortification: 0 },
      buildings: { castle: 1 },
      monthly: {},
      territories: {},
      rivals: {},
      research: { completed: [] },
      quests: { done: [] },
      achievements: [],
      events: { pending: [], cooldowns: {} },
      decisions: [],
      chronicle: [{ turn: 1, title: 'A New Crown', text: 'The old king is dead. A new ruler takes the throne of Eldoria.' }],
      flags: {},
      stats: {},
      lastReport: null
    };
  };
})();
