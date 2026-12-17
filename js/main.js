/* Start-up and click routing. Every button uses data-action. */
(function () {
  'use strict';
  const TB = window.TB;
  const { el, button } = TB.ui;
  let muted = false;

  const note = (message) => TB.bus.emit('notify', { message });

  function paragraphs(list) {
    const box = el('div');
    list.forEach(([lead, text]) => {
      const p = el('p');
      p.append(el('b', '', lead + ' '), text);
      box.appendChild(p);
    });
    return box;
  }

  function intro() {
    TB.ui.openModal('The Crown Is Yours', paragraphs([
      ['Eldoria.', 'Your father is dead, the treasury is thin and rival banners gather beyond the hills.'],
      ['Your task.', 'Feed your people, keep order and grow a small realm into an empire.'],
      ['Remember.', 'Every crown has a price.']
    ]), [button('Not yet', 'btn', 'close'), button('Take the Crown', 'btn btn-primary', 'begin')]);
  }

  const handlers = {
    'new-reign': intro,
    begin() {
      TB.ui.close();
      TB.ui.showScreen('game');
      TB.ui.showView('kingdom');
      TB.engine.start(TB.createState());
    },
    continue() {
      TB.ui.showScreen('game');
      TB.ui.render();
    },
    'how-to'() {
      TB.ui.openModal('How to Play', paragraphs([
        ['Resources.', 'Gold pays your bills and food keeps your people alive.'],
        ['Royal Council.', 'Each choice has a price, and some return months later.'],
        ['Buildings.', 'They produce and protect, but cost upkeep.'],
        ['Next Month.', 'Time moves only when you say so.'],
        ['Expansion.', 'Win territory on the World Map by force or friendship.']
      ]));
    },
    view(t) { TB.ui.showView(t.dataset.view); },
    resource(t) { TB.ui.openResource(t.dataset.res); },
    choose(t) { TB.engine.act('events.choose', { event: t.dataset.event, choice: t.dataset.choice }); },
    'next-month'() { TB.engine.nextTurn(); },
    close() { TB.ui.close(); },
    menu() {
      TB.ui.openModal('Menu', el('p', '', 'Saving arrives in step 9. Closing this page ends the reign.'), [
        button('Return to Title', 'btn', 'to-title'), button('Resume', 'btn btn-primary', 'close')
      ]);
    },
    'to-title'() { TB.ui.close(); TB.ui.showScreen('title'); },
    save() { note('Saving arrives in step 9.'); },
    mute(t) {
      muted = !muted;
      t.setAttribute('aria-pressed', String(muted));
      t.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
      t.querySelector('use').setAttribute('href', muted ? '#i-mute' : '#i-sound');
      if (TB.audio) TB.audio.setMuted(muted);
    }
  };

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-action]');
    if (t && handlers[t.dataset.action]) handlers[t.dataset.action](t);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') TB.ui.close(); });
})();
