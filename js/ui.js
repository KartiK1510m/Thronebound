/* Dashboard rendering, navigation and dialogs. Reads state, never edits it. */
(function () {
  'use strict';
  const TB = window.TB;
  const $ = (id) => document.getElementById(id);
  const { format } = TB.util;
  const tabs = {};
  let currentView = 'kingdom';
  let drawerKey = null;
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

  /* HTML for a button that runs a game action. Arguments are internal ids only. */
  const act = (label, path, id, disabled) => '<button type="button" class="btn btn-small" data-action="act" data-act="' + path + '" data-id="' + (id || '') + '"' + (disabled ? ' disabled' : '') + '>' + label + '</button>';

  function tab(group, list) {
    const active = tabs[group] || list[0][0];
    return { active, html: '<div class="tabs">' + list.map(([id, name]) => '<button type="button" data-action="tab" data-group="' + group + '" data-id="' + id + '"' + (id === active ? ' class="is-active"' : '') + '>' + name + '</button>').join('') + '</div>' };
  }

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

  const status = (s) => s.stability < 30 ? 'In Crisis' : s.stability < 50 ? 'Restless' : s.stability < 75 ? 'Holding' : 'Prosperous';

  /* The most urgent thing the player should know. */
  function counsel(s) {
    const p = s.people;
    const l = TB.economy.ledger(s);
    if (s.over) return 'Your reign has ended: ' + s.over.title + '.';
    if (s.flags.host) return 'The Ashen Host arrives in ' + (s.flags.host - s.turn) + ' months. Strengthen your capital.';
    if (Object.values(s.rivals).some((r) => r.warning)) return 'Enemy troops are massing. They will strike next month!';
    if (s.stability < 40) return 'Whispers of rebellion spread. Lower taxes, feed the people or build a church.';
    if (l.eaten > l.out.food && s.resources.food < l.eaten * 6) return 'We eat more than we grow, Sire. Build farms or buy grain.';
    if (l.net < 0) return 'The crown spends ' + -l.net + ' more gold than it earns each month.';
    if (p.happiness < 45) return 'The people are unhappy. Their patience will not last.';
    if (s.turn === 1) return 'Sire, the treasury is thin and the army weak. A farm would be a wise first order.';
    return 'The realm is quiet. Forecast: ' + (l.net >= 0 ? '+' : '') + l.net + ' gold and ' + (l.out.food - l.eaten >= 0 ? '+' : '') + (l.out.food - l.eaten) + ' food next month.';
  }

  function renderCouncil(s) {
    const body = $('council-body');
    const event = s.events.pending[0];
    if (!event) { body.replaceChildren(el('p', '', counsel(s))); return; }
    const choices = el('div', 'choices');
    event.choices.forEach((c) => {
      const choice = button(c.label, 'choice', 'choose', { event: event.id, choice: c.id });
      choice.disabled = !TB.events.affordable(s, TB.events.effects(event.id, Number(c.id)));
      choice.appendChild(el('small', '', c.hint));
      choices.appendChild(choice);
    });
    body.replaceChildren(el('h4', '', event.title), el('p', '', event.text), choices);
  }

  function renderObjectives(s) {
    $('quest-list').replaceChildren(...TB.quests.current(s).slice(0, 2).map((q) => {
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
    if (!s || currentView === 'kingdom') return;
    TB[currentView === 'chronicle' ? 'quests' : currentView].render($('root-' + currentView), s);
  }

  function drawerHtml(s, key) {
    const row = (k, v) => '<div class="row"><span>' + k + '</span><b>' + (typeof v === 'number' ? format(v) : v) + '</b></div>';
    const l = TB.economy.ledger(s);
    if (key === 'gold') {
      return row('Gold', s.resources.gold) + row('Taxes', Math.round(l.gold.taxes)) + row('Trade', l.gold.trade) + row('Lands', Math.round(l.gold.lands)) +
        row('Building upkeep', -l.costs.buildings) + row('Army upkeep', -l.costs.army) + row('Interest', -l.costs.interest) + row('Monthly balance', l.net) + row('Debt', s.debt) +
        '<div class="actions">' + act('Borrow 500', 'economy.borrow', '', s.debt >= 1500) + act('Repay up to 500', 'economy.repay', '', !s.debt) + '</div>' +
        '<h3>Tax policy</h3><p class="muted">Low pleases the people. High fills the treasury but breeds revolt.</p><div class="actions">' +
        ['low', 'normal', 'high'].map((t) => act(t + (t === s.taxRate ? ' ✓' : ''), 'economy.tax', t, t === s.taxRate)).join('') + '</div>' +
        '<h3>Market (lots of 100)</h3>' + Object.entries(TB.economy.PRICE).map(([k, p]) => row(k + ': ' + format(s.resources[k]),
          act('Buy ' + p * 100, 'economy.buy', k, s.resources.gold < p * 100) + ' ' + act('Sell ' + p * 50, 'economy.sell', k, s.resources[k] < 100))).join('');
    }
    if (key === 'food') {
      return row('Food in store', s.resources.food) + row('Grown next month', l.out.food) + row('Eaten next month', -l.eaten) + row('Food security', Math.round(TB.population.foodSecurity(s)) + ' / 100') +
        '<p class="muted">Harvests are larger in summer and smaller in winter.</p><div class="actions">' + act('Buy 100 food (120 gold)', 'economy.buy', 'food', s.resources.gold < 120) + '</div>';
    }
    if (key === 'people') {
      const p = s.people;
      return row('Population', p.population) + row('Room for', Math.round(TB.population.capacity(s))) + row('Health', Math.round(p.health)) + row('Loyalty', Math.round(p.loyalty)) +
        row('Education', p.education) + row('Crime', p.crime) + row('Unemployment', p.unemployment + '%') + row('Reputation', Math.round(s.reputation)) +
        '<h3>Why happiness is changing</h3><p class="muted">Happiness drifts toward the sum of these.</p>' + TB.population.factors(s).map(([k, v]) => row(k, v)).join('');
    }
    return row('Infantry', s.army.infantry) + row('Archers', s.army.archers) + row('Cavalry', s.army.cavalry) + row('Battle power', TB.military.power(s)) + row('Morale', Math.round(s.army.morale)) +
      '<div class="actions"><button type="button" class="btn btn-small" data-action="view" data-view="military">Manage army</button></div>';
  }

  function renderDrawer() {
    const titles = { gold: 'Treasury', food: 'Granary', people: 'The People', army: 'The Army' };
    $('drawer-title').textContent = titles[drawerKey];
    $('drawer-body').innerHTML = drawerHtml(TB.state, drawerKey);
  }

  function render() {
    const s = TB.state;
    if (!s) return;
    renderDashboard(s);
    renderView();
    if (!$('drawer').hidden) renderDrawer();
    $('btn-next').classList.toggle('is-blocked', !!TB.engine.blocker());
  }

  TB.ui = {
    el, button, act, tab, render,

    setTab(group, id) { tabs[group] = id; render(); },

    showScreen(name) {
      $('screen-title').hidden = name !== 'title';
      $('screen-game').hidden = name !== 'game';
      $('btn-continue').disabled = !TB.state && !TB.saveSystem.exists('auto');
    },

    showView(name) {
      currentView = name;
      TB.ui.close();
      document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== 'view-' + name; });
      document.querySelectorAll('.nav-item').forEach((b) => {
        const on = b.dataset.view === name;
        b.classList.toggle('is-active', on);
        if (on) b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
      });
      document.querySelector('.stage').scrollTop = 0;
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
      lastFocus = document.activeElement;
      drawerKey = key;
      renderDrawer();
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
