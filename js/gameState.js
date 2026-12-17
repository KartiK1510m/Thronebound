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
      buildings: {},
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
