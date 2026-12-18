/* The Royal Chronicle, yearly summaries, defeat checks and endings. */
(function () {
  'use strict';
  const TB = window.TB;
  const U = TB.util;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MAX_TURNS = 360;

  function ending(s) {
    const rivals = Object.values(s.rivals);
    const allies = rivals.filter((r) => r.treaty === 'alliance').length;
    const trades = rivals.filter((r) => r.treaty !== 'none').length;
    const p = s.people;
    const scores = {
      'The People’s King': p.happiness + p.loyalty - 70,
      'The Ruthless Conqueror': (s.stats.conquests || 0) * 16 + (50 - s.reputation),
      'The Merchant Emperor': Math.min(80, s.resources.gold / 70) + trades * 12,
      'The Eternal Diplomat': allies * 35 + U.pacts(s).length * 8 + (s.reputation - 50) - (s.stats.wars || 0) * 10,
      'The Forgotten Tyrant': (100 - p.happiness) + (s.stats.rebellions || 0) * 20 - 25
    };
    return Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0];
  }

  function finish(s, outcome, reason) {
    const title = outcome === 'defeat' ? 'The Forgotten Tyrant' : ending(s);
    s.over = { outcome, title, reason };
    s.events.pending = [];
    TB.bus.emit('chronicle:add', { title: 'The End of the Reign', text: reason + ' History remembers: ' + title + '.' });
  }

  function process(s, report) {
    if (s.flags.host && s.turn >= s.flags.host) {
      const defence = TB.territories.defencePower(s, 'eldoria');
      const win = defence * (0.9 + U.random(s) * 0.2) >= 450;
      TB.bus.emit('sound', win ? 'victory' : 'defeat');
      finish(s, win ? 'victory' : 'defeat', win ? 'You broke the Ashen Host and secured the Eternal Throne.' : 'The Ashen Host overran your walls.');
      return;
    }
    if (s.stability < 12) {
      s.stats.collapse = (s.stats.collapse || 0) + 1;
      if (s.stats.collapse === 1) report.messages.unshift({ message: 'Your throne is collapsing! Three months of this will end your reign.', type: 'warn' });
    } else s.stats.collapse = 0;
    if (s.stats.collapse >= 4 || s.people.population < 100) finish(s, 'defeat', 'The realm fell apart and the crown was cast down.');
    else if (s.turn >= MAX_TURNS) finish(s, 'victory', 'After thirty years, your long reign passed into legend.');
    else if (s.month === 0) {
      const y = s.stats.year || { conquests: 0, rebellions: 0 };
      const conquests = (s.stats.conquests || 0) - y.conquests;
      const revolts = (s.stats.rebellions || 0) - y.rebellions;
      const [title, text] = revolts ? ['The Year of Revolt', 'Anger in the streets marked the year.']
        : conquests ? ['The Year of Banners', 'The realm grew by ' + conquests + ' conquest(s).']
        : s.people.happiness >= 70 ? ['The Golden Harvest', 'The people prospered and praised the crown.']
        : s.people.happiness < 45 ? ['The Lean Year', 'Hardship weighed on every household.']
        : ['A Year of Steady Rule', 'The crown held its course.'];
      TB.bus.emit('chronicle:add', { title: 'Year ' + (s.year - 1) + ': ' + title, text });
      s.stats.year = { conquests: s.stats.conquests || 0, rebellions: s.stats.rebellions || 0 };
    }
  }

  TB.chronicle = {
    process, ending, esc,
    actions: {
      conclude(s) {
        if (s.turn < 24) return { ok: false, message: 'Rule for at least two years before passing on the crown.' };
        finish(s, 'victory', 'You laid down the crown by your own choice.');
        return { ok: true };
      }
    },
    html: (s) => '<div class="card">' + s.chronicle.slice().reverse().map((c) =>
      '<div class="entry"><small class="muted">Year ' + (Math.floor((c.turn - 1) / 12) + 1) + ', ' + TB.MONTHS[(c.turn - 1) % 12] + '</small><h4>' + esc(c.title) + '</h4><p>' + esc(c.text) + '</p></div>').join('') +
      '</div><p>' + TB.ui.act('Conclude reign (after 2 years)', 'chronicle.conclude', '', s.turn < 24 || !!s.over) + '</p>',
    burden: (s) => '<p class="muted">The realm remembers. Some choices have yet to be answered.</p><div class="card">' + (s.decisions.slice().reverse().map((d) =>
      '<div class="entry"><small class="muted">Turn ' + d.turn + (d.factions.length ? ' · ' + esc(d.factions.join(', ')) : '') + '</small><h4>' + esc(d.title) + '</h4><p>' + esc(d.choice) + '. <span class="muted">' + esc(d.immediate) + '</span></p><p>' +
      (d.resolved ? esc(d.resolved) : '<span class="badge">This matter is not yet settled</span>') + '</p></div>').join('') || '<p>No decisions yet.</p>') + '</div>'
  };
})();
