/* Versioned LocalStorage saves: autosave, manual slot and a backup of the previous reign. */
(function () {
  'use strict';
  const TB = window.TB;
  const VERSION = 1;
  const SLOTS = { auto: 'thronebound.auto', manual: 'thronebound.manual', previous: 'thronebound.previous' };

  const read = (key) => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); return true; } catch (e) { return false; } };

  /* Rejects anything that does not have the shape of a current save. */
  function load(slot) {
    try {
      const s = JSON.parse(read(SLOTS[slot]));
      const fresh = TB.createState(0);
      const ok = s && s.version === VERSION && Object.keys(fresh).every((k) => fresh[k] === null || (s[k] !== undefined && typeof s[k] === typeof fresh[k])) &&
        Object.values(s.resources).every(Number.isFinite) && Number.isFinite(s.people.population);
      return ok ? s : null;
    } catch (e) { return null; }
  }

  function save(state, slot) {
    const done = write(SLOTS[slot || 'auto'], JSON.stringify(state));
    const mark = document.getElementById('save-indicator');
    if (mark) mark.textContent = done ? 'Saved' : 'Save unavailable';
    return done;
  }

  TB.saveSystem = {
    save, load,
    exists: (slot) => read(SLOTS[slot]) !== null,
    backup() { const current = read(SLOTS.auto); if (current && load('auto')) write(SLOTS.previous, current); },
    reset() { try { Object.values(SLOTS).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* storage blocked */ } }
  };
})();
