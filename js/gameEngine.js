/* Turn pipeline and the single entry point for player actions. No DOM access. */
(function () {
  'use strict';
  const TB = window.TB;
  const PIPELINE = ['economy', 'buildings', 'research', 'population', 'military',
    'diplomacy', 'ai', 'events', 'quests', 'achievements', 'chronicle'];
  const CHRONICLE_LIMIT = 200;

  const snapshot = (s) => Object.assign({}, s.resources, {
    population: s.people.population,
    happiness: s.people.happiness,
    army: TB.util.armyStrength(s),
    stability: s.stability
  });

  function changed() {
    if (TB.saveSystem) TB.saveSystem.save(TB.state);
    TB.bus.emit('state:changed', TB.state);
  }

  TB.bus.on('chronicle:add', (entry) => {
    const s = TB.state;
    if (!s) return;
    s.chronicle.push({ turn: s.turn, title: entry.title, text: entry.text });
    if (s.chronicle.length > CHRONICLE_LIMIT) s.chronicle.shift();
  });

  TB.engine = {
    start(state) {
      TB.state = state;
      PIPELINE.forEach((name) => {
        if (TB[name] && TB[name].init) TB[name].init(state);
      });
      TB.bus.emit('state:changed', state);
    },

    /* Why Next Month is unavailable, or null if it can be pressed. */
    blocker() {
      if (!TB.state) return 'No reign is in progress.';
      if (TB.state.over) return 'Your reign has ended.';
      if (TB.state.events.pending.some((e) => e.mandatory)) return 'The Royal Council awaits your decision.';
      return null;
    },

    act(path, args) {
      const [moduleName, verb] = path.split('.');
      const action = TB[moduleName] && TB[moduleName].actions && TB[moduleName].actions[verb];
      if (!action || !TB.state || TB.state.over) return { ok: false, message: 'That cannot be done now.' };
      const result = action(TB.state, args || {});
      if (result.message) TB.bus.emit('notify', { message: result.message, type: result.ok ? 'success' : 'warn' });
      if (result.ok) {
        if (TB.quests && TB.quests.check) TB.quests.check(TB.state);
        if (TB.achievements && TB.achievements.check) TB.achievements.check(TB.state);
        changed();
      }
      return result;
    },

    nextTurn() {
      const reason = this.blocker();
      if (reason) {
        TB.bus.emit('notify', { message: reason, type: 'warn' });
        return false;
      }
      const s = TB.state;
      const before = snapshot(s);
      s.turn += 1;
      s.month = (s.month + 1) % 12;
      if (s.month === 0) s.year += 1;

      const report = { messages: [], delta: {} };
      PIPELINE.forEach((name) => {
        if (TB[name] && TB[name].process) TB[name].process(s, report);
      });

      const after = snapshot(s);
      Object.keys(after).forEach((key) => { report.delta[key] = Math.round(after[key] - before[key]); });
      s.lastReport = report;

      changed();
      TB.bus.emit('turn:ended', report);
      report.messages.slice(0, 3).forEach((m) => TB.bus.emit('notify', m));
      return true;
    }
  };
})();
