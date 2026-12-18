/* Start-up and click routing. Every button uses data-action. */
(function () {
  'use strict';
  const TB = window.TB;
  const { el, button } = TB.ui;
  const save = TB.saveSystem;
  let endingShown = null;

  const note = (message, type) => TB.bus.emit('notify', { message, type });

  function paragraphs(list) {
    const box = el('div');
    list.forEach(([lead, text]) => {
      const p = el('p');
      p.append(el('b', '', lead + ' '), text);
      box.appendChild(p);
    });
    return box;
  }

  function confirm(title, text, label, action, data) {
    TB.ui.openModal(title, el('p', '', text), [button('Cancel', 'btn', 'close'), button(label, 'btn btn-primary', action, data)]);
  }

  function enter(state) {
    TB.ui.close();
    TB.tutorial.end();
    endingShown = null;
    TB.ui.showScreen('game');
    TB.ui.showView('kingdom');
    TB.engine.start(state);
  }

  function loadSlot(slot) {
    const state = save.load(slot);
    if (!state) { note('That save is missing or damaged. It has been left untouched.', 'warn'); return; }
    enter(state);
  }

  function showEnding() {
    const s = TB.state;
    if (!s || !s.over || endingShown === s) return;
    endingShown = s;
    TB.ui.openModal(s.over.outcome === 'victory' ? 'Your Legacy' : 'The Crown Has Fallen', paragraphs([
      [s.over.title + '.', s.over.reason],
      ['Reign:', s.turn + ' months, ' + TB.util.owned(s).length + ' territories, ' + TB.util.format(s.people.population) + ' people, ' + s.achievements.length + ' achievements.']
    ]), [button('Read the Chronicle', 'btn', 'read-chronicle'), button('New Reign', 'btn btn-primary', 'begin')]);
  }
  TB.bus.on('state:changed', showEnding);

  const handlers = {
    'new-reign'() {
      TB.ui.openModal('The Crown Is Yours', paragraphs([
        ['Eldoria.', 'Your father is dead, the treasury is thin and rival banners gather beyond the hills.'],
        ['Your task.', 'Feed your people, keep order and grow a small realm into an empire.'],
        ['Remember.', 'Every crown has a price.' + (save.exists('auto') ? ' Your current reign will be kept as the previous save.' : '')]
      ]), [button('Not yet', 'btn', 'close'), button('Take the Crown', 'btn btn-primary', 'begin')]);
    },
    begin() {
      save.backup();
      enter(TB.createState());
      save.save(TB.state);
      TB.tutorial.start();
    },
    continue() {
      if (TB.state) { TB.ui.showScreen('game'); TB.ui.render(); } else loadSlot('auto');
    },
    'how-to'() {
      TB.ui.openModal('How to Play', paragraphs([
        ['Resources.', 'Select Gold, Food, Population or Army for details. Taxes and trade are under Gold.'],
        ['Royal Council.', 'Each choice has a price, and some return months later.'],
        ['Buildings.', 'They produce and protect, but cost upkeep. A Library opens research.'],
        ['Next Month.', 'Time moves only when you say so.'],
        ['Expansion.', 'On the World Map, attack neighbours or befriend them.'],
        ['Victory.', 'Reach the fifth era and defeat the Ashen Host. Lasting instability ends your reign.']
      ]));
    },
    view(t) { TB.ui.showView(t.dataset.view); },
    resource(t) { TB.ui.openResource(t.dataset.res); },
    tab(t) { TB.ui.setTab(t.dataset.group, t.dataset.id); },
    land(t) { TB.map.select(t.dataset.id); },
    choose(t) { TB.engine.act('events.choose', { event: t.dataset.event, choice: t.dataset.choice }); },
    act(t) {
      const { act, id } = t.dataset;
      if (act === 'territories.attack') confirm('March to war?', 'Victory is not certain. Soldiers will die either way.', 'Attack', 'confirmed', { act, id });
      else if (act === 'diplomacy.war') confirm('Declare war?', 'Your people will grumble and the enemy may strike back.', 'Declare War', 'confirmed', { act, id });
      else if (act === 'chronicle.conclude') confirm('End your reign?', 'Your legacy will be judged now.', 'Conclude', 'confirmed', { act, id });
      else TB.engine.act(act, { id });
    },
    confirmed(t) { TB.ui.close(); TB.engine.act(t.dataset.act, { id: t.dataset.id }); },
    'next-month'() { if (TB.engine.nextTurn()) TB.audio.play('click'); },
    close() { TB.ui.close(); },
    'read-chronicle'() { TB.ui.close(); TB.ui.showView('chronicle'); TB.ui.setTab('chronicle', 'chronicle'); },
    'tour-next'() { TB.tutorial.next(); },
    'tour-end'() { TB.tutorial.end(); },
    menu() {
      const list = el('div', 'actions');
      [['Save to manual slot', 'save'], ['Load manual save', 'load', 'manual'], ['Load autosave', 'load', 'auto'], ['Load previous reign', 'load', 'previous'], ['New reign', 'new-reign'], ['Replay tutorial', 'replay'], ['How to play', 'how-to'], ['Return to title', 'to-title'],['Developer Site', 'dev-portfolio'], ['Delete all saves', 'reset']].forEach(([label, action, slot]) => {
        const b = button(label, 'btn btn-small' + (action === 'reset' ? ' btn-danger' : ''), action, slot ? { slot } : {});
        if (slot) b.disabled = !save.exists(slot);
        list.appendChild(b);
      });
      TB.ui.openModal('Menu', list);
    },
    load(t) { loadSlot(t.dataset.slot); },
    replay() { TB.ui.close(); TB.ui.showView('kingdom'); TB.tutorial.start(); },
    reset() { confirm('Delete all saves?', 'This removes every saved reign from this browser. It cannot be undone.', 'Delete', 'reset-yes'); },
    'reset-yes'() {
      save.reset();
      TB.state = null;
      TB.ui.close();
      TB.ui.showScreen('title');
      note('All saves deleted.');
    },
    'to-title'() { TB.ui.close(); TB.tutorial.end(); TB.ui.showScreen('title'); },
    save() {
      if (!TB.state) return;
      const ok = save.save(TB.state, 'manual') && save.save(TB.state);
      note(ok ? 'Reign saved.' : 'This browser is blocking saves.', ok ? 'success' : 'warn');
      TB.ui.close();
    },
    mute() { TB.audio.setMuted(!TB.audio.isMuted()); showMute(); },
    'dev-portfolio'() {
      window.open('https://kartik1510m.github.io/Portfolio-Site/', '_blank');
    },
  };
  

  function showMute() {
    const b = document.querySelector('[data-action=mute]');
    const muted = TB.audio.isMuted();
    b.setAttribute('aria-pressed', String(muted));
    b.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
    b.querySelector('use').setAttribute('href', muted ? '#i-mute' : '#i-sound');
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-action]');
    if (!t || !handlers[t.dataset.action]) return;
    TB.audio.unlock();
    if (t.dataset.action !== 'next-month') TB.audio.play('click');
    handlers[t.dataset.action](t);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') TB.ui.close();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('territory')) {
      e.preventDefault();
      TB.map.select(e.target.dataset.id);
    }
  });

  showMute();
  TB.ui.showScreen('title');
})();
