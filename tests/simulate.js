/* Headless rules test: node tests/simulate.js
   Plays many seeded reigns and checks that values stay finite and in range. */
'use strict';
const fs = require('fs');
const path = require('path');
global.window = global;
const files = ['gameState', 'gameEngine', 'economy', 'population', 'buildings', 'research', 'military', 'territories', 'diplomacy', 'ai', 'events', 'quests', 'achievements', 'chronicle'];
files.forEach((f) => (0, eval)(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8')));
TB.ui = { act: () => '', tab: () => ({ active: '', html: '' }) };
const U = TB.util;

function check(s) {
  const nums = [...Object.values(s.resources), ...Object.values(s.people), s.stability, s.reputation, s.debt, ...Object.values(s.army)];
  if (!nums.every((n) => Number.isFinite(n) && n >= 0)) throw new Error('bad value at turn ' + s.turn + ': ' + JSON.stringify([s.resources, s.people, s.army]));
  if (s.stability > 100 || s.people.happiness > 100) throw new Error('out of range');
}

function smart(s, act) {
  const want = ['farm', 'farm', 'market', 'barracks', 'library', 'church', 'farm', 'blacksmith', 'hospital', 'market', 'castle', 'library', 'watchtower', 'farm', 'castle', 'castle', 'port', 'barracks', 'church', 'castle'];
  const level = {};
  for (const id of want) {
    level[id] = (level[id] || 0) + 1;
    if (U.lv(s, id) < level[id] && !TB.buildings.requirement(s, id)) { if (U.canPay(s, TB.buildings.cost(s, id))) act('buildings.build', { id }); break; }
  }
  Object.keys(TB.research.defs).forEach((id) => act('research.start', { id }));
  if (s.resources.food < 200 && s.resources.gold > 200) act('economy.buy', { id: 'food' });
  ['iron', 'stone', 'wood'].forEach((id) => { if (s.resources[id] < 60 && s.resources.gold > 700) act('economy.buy', { id }); });
  if (s.resources.gold > 500) { act('military.recruit', { id: 'infantry' }); act('military.recruit', { id: 'archers' }); }
  if (s.resources.gold > 900) { act('military.weapons'); act('military.train'); }
  Object.keys(s.territories).forEach((id) => {
    const t = s.territories[id];
    if (t.owner === 'neutral' && s.resources.gold > 600) { act('territories.envoy', { id }); act('territories.annex', { id }); }
    if (!TB.territories.attackBlock(s, id) && TB.military.odds(TB.military.power(s), t.defence) > 80) act('territories.attack', { id });
  });
  ['golden', 'north'].forEach((id) => { if (s.resources.gold > 700) act('diplomacy.gift', { id }); act('diplomacy.trade', { id }); act('diplomacy.alliance', { id }); });
}

const act = (p, a) => TB.engine.act(p, a);
function play(seed, style, months) {
  TB.engine.start(TB.createState(seed));
  const s = TB.state;
  while (!s.over && s.turn < months) {
    while (s.events.pending.length) {
      const e = s.events.pending[0];
      const ok = e.choices.filter((c) => TB.events.affordable(s, TB.events.effects(e.id, Number(c.id))));
      if (!ok.length) throw new Error('no affordable choice: ' + e.id);
      const pick = style === 'passive' ? ok[ok.length - 1] : ok[Math.floor(U.random(s) * ok.length)];
      act('events.choose', { event: e.id, choice: pick.id });
    }
    if (style === 'smart') smart(s, act);
    TB.engine.nextTurn();
    check(s);
    JSON.parse(JSON.stringify(s));
  }
  return s;
}

console.log('events defined:', TB.events.count);
for (const style of ['passive', 'smart']) {
  const runs = [];
  for (let seed = 1; seed <= 40; seed++) runs.push(play(seed, style, 362));
  const avg = (f) => Math.round(runs.reduce((n, s) => n + f(s), 0) / runs.length);
  const tally = {};
  runs.forEach((s) => { const k = s.over ? s.over.outcome + ': ' + s.over.title : 'running'; tally[k] = (tally[k] || 0) + 1; });
  console.log(style, { avgMonths: avg((s) => s.turn), shortest: Math.min(...runs.map((s) => s.turn)), era: avg((s) => s.era), lands: avg((s) => U.owned(s).length), gold: avg((s) => s.resources.gold), pop: avg((s) => s.people.population), happiness: avg((s) => s.people.happiness), tally });
}
