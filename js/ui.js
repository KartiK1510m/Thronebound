/* Dashboard rendering, navigation and dialogs. Reads state, never edits it. */
(function () {
  'use strict';
  const TB = window.TB;
  const $ = (id) => document.getElementById(id);
  const { format } = TB.util;
  let currentView = 'kingdom';
  let lastFocus = null;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(label, className, action, data) {
    const node = el('button', className, label);
    node.type = 'button';
    node.dataset.action = action;
    Object.assign(node.dataset, data || {});
    return node;
  }

  /* Writes only when the value differs, and flashes live updates. */
  function setText(id, value) {
    const node = $(id);
    const text = String(value);
    if (node.textContent === text) return;
    node.textContent = text;
    node.classList.remove('changed');
    void node.offsetWidth; // restart the CSS animation
    node.classList.add('changed');
  }

  function setBar(id, value) {
    const bar = $(id);
    bar.style.width = TB.util.clamp(value) + '%';
    bar.parentElement.classList.toggle('low', value < 35);
  }

  function status(s) {
    if (s.stability < 30) return 'In Crisis';
    if (s.stability < 50) return 'Restless';
    if (s.stability < 75) return 'Struggling';
    return 'Prosperous';
  }

  /* The most urgent thing the player should know. */
  function counsel(s) {
    const p = s.people;
    if (s.resources.food < p.population * 0.3) return 'Our granaries run low, Sire. Hunger will soon turn the people against us.';
    if (s.resources.gold < 150) return 'The treasury is nearly bare. Spend carefully.';
    if (s.stability < 40) return 'Whispers of rebellion spread. Restore order before it is too late.';
    if (p.happiness < 40) return 'The people are unhappy, Sire. Their patience will not last.';
    if (s.turn === 1) return 'Sire, the old king has left a thin treasury and a weak army. The council awaits your first command.';
    return 'The realm is quiet this month. Use the calm to prepare.';
  }

  function renderCouncil(s) {
    const body = $('council-body');
    const event = s.events.pending[0];
    if (!event) {
      body.replaceChildren(el('p', '', counsel(s)));
      return;
    }
    const choices = el('div', 'choices');
    event.choices.forEach((c) => {
      const choice = button(c.label, 'choice', 'choose', { event: event.id, choice: c.id });
      if (c.hint) choice.appendChild(el('small', '', c.hint));
      choices.appendChild(choice);
    });
    body.replaceChildren(el('h4', '', event.title), el('p', '', event.text), choices);
  }

  function renderObjectives(s) {
    const list = TB.quests && TB.quests.current ? TB.quests.current(s) : TB.OBJECTIVES;
    $('quest-list').replaceChildren(...list.slice(0, 2).map((q) => {
      const value = Math.min(q.target, Math.floor(q.value(s)));
      const card = el('div', 'quest-card');
      const progress = el('div', 'progress');
      const fill = el('i');
      fill.style.width = (value / q.target) * 100 + '%';
      progress.appendChild(fill);
      card.append(el('span', '', q.title), el('b', '', format(value) + ' / ' + format(q.target)), progress);
      return card;
    }));
  }

  function renderDashboard(s) {
    const delta = (s.lastReport && s.lastReport.delta) || {};
    setText('kingdom-name', s.kingdomName);
    setText('game-date', 'Year ' + s.year + ' · ' + TB.MONTHS[s.month]);
    setText('kingdom-status', status(s));

    setText('res-gold', format(s.resources.gold));
    setText('res-food', format(s.resources.food));
    setText('res-people', format(s.people.population));
    setText('res-army', format(TB.util.armyStrength(s)));
    [['gold', 'gold'], ['food', 'food'], ['people', 'population'], ['army', 'army']].forEach(([id, key]) => {
      const d = delta[key] || 0;
      const node = $('delta-' + id);
      node.textContent = d ? (d > 0 ? '+' : '') + format(d) : '';
      node.className = 'delta ' + (d > 0 ? 'good' : 'bad');
    });

    setText('val-happiness', Math.round(s.people.happiness));
    setBar('bar-happiness', s.people.happiness);
    setText('val-stability', Math.round(s.stability));
    setBar('bar-stability', s.stability);
    setText('val-era', ['I', 'II', 'III', 'IV', 'V'][s.era - 1]);
    setText('era-name', TB.ERAS[s.era - 1]);

    renderCouncil(s);
    renderObjectives(s);
  }

  function renderView() {
    const s = TB.state;
    if (!s) return;
    const module = TB[currentView === 'chronicle' ? 'quests' : currentView];
    if (currentView === 'kingdom') return;
    if (module && module.render) module.render($('root-' + currentView), s);
  }

  function render() {
    const s = TB.state;
    if (!s) return;
    renderDashboard(s);
    renderView();
    $('btn-next').classList.toggle('is-blocked', !!TB.engine.blocker());
  }

  TB.ui = {
    el, button, render,

    showScreen(name) {
      $('screen-title').hidden = name !== 'title';
      $('screen-game').hidden = name !== 'game';
      $('btn-continue').disabled = !TB.state;
    },

    showView(name) {
      currentView = name;
      document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== 'view-' + name; });
      document.querySelectorAll('.nav-item').forEach((b) => {
        const on = b.dataset.view === name;
        b.classList.toggle('is-active', on);
        if (on) b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
      });
      renderView();
    },

    /* content: a node. actions: buttons; defaults to a single Close. */
    openModal(title, content, actions) {
      lastFocus = document.activeElement;
      $('modal-title').textContent = title;
      $('modal-body').replaceChildren(content);
      $('modal-actions').replaceChildren(...(actions || [button('Close', 'btn btn-primary', 'close')]));
      $('modal').hidden = false;
      $('modal-actions').lastElementChild.focus();
    },

    openResource(key) {
      const s = TB.state;
      const rows = {
        gold: [['Gold', s.resources.gold], ['Debt', s.debt], ['Tax rate', s.taxRate], ['Wood', s.resources.wood], ['Stone', s.resources.stone], ['Iron', s.resources.iron]],
        food: [['Food in store', s.resources.food]],
        people: [['Population', s.people.population], ['Happiness', s.people.happiness], ['Health', s.people.health], ['Loyalty', s.people.loyalty], ['Education', s.people.education], ['Crime', s.people.crime], ['Unemployment %', s.people.unemployment]],
        army: [['Infantry', s.army.infantry], ['Archers', s.army.archers], ['Cavalry', s.army.cavalry], ['Morale', s.army.morale]]
      }[key];
      const titles = { gold: 'Treasury', food: 'Granary', people: 'The People', army: 'The Army' };
      lastFocus = document.activeElement;
      $('drawer-title').textContent = titles[key];
      $('drawer-body').replaceChildren(...rows.map(([label, value]) => {
        const row = el('div', 'row');
        row.append(el('span', '', label), el('b', '', typeof value === 'number' ? format(value) : value));
        return row;
      }));
      $('drawer').hidden = false;
      $('drawer').querySelector('button').focus();
    },

    close() {
      const wasOpen = !$('modal').hidden || !$('drawer').hidden;
      $('modal').hidden = true;
      $('drawer').hidden = true;
      if (wasOpen && lastFocus) lastFocus.focus();
    }
  };

  TB.bus.on('state:changed', render);

  const tip = $('tooltip');
  document.addEventListener('pointerover', (e) => {
    const target = e.target.closest('[data-tip]');
    if (!target || e.pointerType === 'touch') { tip.hidden = true; return; }
    tip.textContent = target.dataset.tip;
    tip.hidden = false;
    const r = target.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(r.left, window.innerWidth - tip.offsetWidth - 8)) + 'px';
    tip.style.top = (r.bottom + 8) + 'px';
  });
})();
