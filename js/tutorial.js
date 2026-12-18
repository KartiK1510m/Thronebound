/* Five short, skippable steps that highlight the real controls. */
(function () {
  'use strict';
  const TB = window.TB;
  const STEPS = [
    ['.resource-bar', 'Resources', 'Gold pays your bills and food feeds your people. Select any of them for details, taxes and trade.'],
    ['#council', 'Royal Council', 'Problems and opportunities appear here. You must answer before the next month.'],
    ['[data-view=buildings]', 'Buildings', 'Start with a Farm: your people currently eat more than the fields grow in winter.'],
    ['#btn-next', 'Next Month', 'Time advances only when you press this.'],
    ['[data-view=map]', 'Expansion', 'Win neighbouring lands by force, or befriend them with envoys.']
  ];
  let step = -1;
  let box = null;

  function end() {
    document.querySelectorAll('.spotlight').forEach((n) => n.classList.remove('spotlight'));
    if (box) box.remove();
    box = null;
    step = -1;
  }

  function next() {
    step += 1;
    if (step >= STEPS.length) { end(); return; }
    const [selector, title, text] = STEPS[step];
    document.querySelectorAll('.spotlight').forEach((n) => n.classList.remove('spotlight'));
    document.querySelector(selector).classList.add('spotlight');
    if (!box) {
      box = document.createElement('div');
      box.className = 'card coach';
      box.setAttribute('role', 'dialog');
      document.body.appendChild(box);
    }
    box.innerHTML = '<h3>' + title + ' <small class="muted">' + (step + 1) + '/' + STEPS.length + '</small></h3><p>' + text + '</p>' +
      '<div class="modal-actions"><button class="btn btn-small btn-ghost" data-action="tour-end">Skip</button><button class="btn btn-small btn-primary" data-action="tour-next">' +
      (step === STEPS.length - 1 ? 'Begin' : 'Next') + '</button></div>';
  }

  TB.tutorial = { start() { end(); next(); }, next, end };
})();
