/* SVG world map: built once, then only classes and the side panel change. */
(function () {
  'use strict';
  const TB = window.TB;
  const U = TB.util;
  const NS = 'http://www.w3.org/2000/svg';
  let selected = 'eldoria';
  let built = null;

  /* Jittered corners and edge midpoints are shared, so borders always meet. */
  const jitter = (a, b, n) => ((Math.sin(a * 91.7 + b * 47.3) * 43758.5) % 1) * n;
  const corner = (c, r) => [50 + c * 175 + jitter(c, r, 30), 40 + r * 135 + jitter(r + 7, c, 26)];
  function middle(a, b) {
    const x = (a[0] + b[0]) / 2;
    const y = (a[1] + b[1]) / 2;
    return [x + jitter(x, y, 22), y + jitter(y, x, 22)];
  }

  function svg(tag, attrs) {
    const node = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    return node;
  }

  function build(root) {
    root.innerHTML = '<div class="map-layout"><div><svg class="world-map" viewBox="0 0 800 620" aria-label="World map"></svg>' +
      '<div class="map-legend">' + [['player', 'Yours'], ['friendly', 'Friendly'], ['neutral', 'Neutral'], ['enemy', 'Enemy']]
        .map(([c, n]) => '<span><i class="swatch ' + c + '"></i>' + n + '</span>').join('') + '</div></div><div class="card" id="land-info"></div></div>';
    const map = root.querySelector('svg');
    const nodes = {};
    Object.entries(TB.territories.defs).forEach(([id, d]) => {
      const c = [corner(d.col, d.row), corner(d.col + 1, d.row), corner(d.col + 1, d.row + 1), corner(d.col, d.row + 1)];
      const points = c.flatMap((p, i) => [p, middle(...[p, c[(i + 1) % 4]].sort((a, b) => a[0] - b[0] || a[1] - b[1]))]);
      const shape = svg('polygon', { points: points.map((p) => p.join(',')).join(' '), tabindex: 0, role: 'button', 'data-action': 'land', 'data-id': id, 'aria-label': d.name });
      const cx = c.reduce((n, p) => n + p[0], 0) / 4;
      const cy = c.reduce((n, p) => n + p[1], 0) / 4;
      const label = svg('text', { x: cx, y: cy, class: 'territory-label' });
      label.textContent = d.name;
      map.append(shape, label);
      nodes[id] = shape;
    });
    built = { root, nodes };
  }

  function info(s) {
    const id = selected;
    const d = TB.territories.defs[id];
    const t = s.territories[id];
    const rival = TB.diplomacy.defs[t.owner];
    const owner = t.owner === 'player' ? 'Your realm' : rival ? rival.name : 'Independent';
    const row = (k, v) => '<div class="row"><span>' + k + '</span><b>' + v + '</b></div>';
    let html = '<h3>' + d.name + '</h3><p class="muted">' + d.importance + '</p>' + row('Owner', owner) + row('Resource', d.resource) +
      row('Population', U.format(t.population)) + row('Defence', t.defence);
    if (t.owner === 'player') {
      html += row('Defence with army', TB.territories.defencePower(s, id)) + '<p class="muted">Fortify: 80 gold, 60 stone, +25 defence.</p>' + TB.ui.act('Fortify', 'territories.fortify', id);
    } else {
      const block = TB.territories.attackBlock(s, id);
      html += row('To conquer', 'Era ' + d.era + ', shared border') + row('Your power', TB.military.power(s));
      if (block) html += '<p class="muted">' + block + '</p>';
      else html += row('Chance of victory', TB.military.odds(TB.military.power(s), t.defence) + '%') + '<p class="muted">Campaign: 50 gold, 40 food and some casualties.</p>' + TB.ui.act('Attack', 'territories.attack', id);
      if (t.owner === 'neutral' && TB.territories.borders(s, id, 'player')) {
        html += t.pact
          ? '<p class="good">Trading with you.</p>' + TB.ui.act('Unite peacefully (500 gold)', 'territories.annex', id)
          : TB.ui.act('Send envoys (200 gold)', 'territories.envoy', id);
      }
      if (rival) html += '<button class="btn btn-small" data-action="view" data-view="diplomacy">Open diplomacy</button>';
    }
    document.getElementById('land-info').innerHTML = '<div class="actions">' + html + '</div>';
  }

  TB.map = {
    select(id) { selected = id; TB.ui.render(); },
    render(root, s) {
      if (!built || built.root !== root || !root.firstElementChild || !root.querySelector('svg')) build(root);
      Object.entries(built.nodes).forEach(([id, node]) => {
        node.setAttribute('class', 'territory ' + TB.territories.relationClass(s, id) + (id === selected ? ' is-selected' : ''));
      });
      info(s);
    }
  };
})();
