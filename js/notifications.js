/* Toast messages: at most three on screen, each removed after a few seconds. */
(function () {
  'use strict';
  const TB = window.TB;
  const MAX = 3;

  TB.bus.on('notify', ({ message, type }) => {
    const box = document.getElementById('toasts');
    const el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = message;
    box.appendChild(el);
    while (box.children.length > MAX) box.firstElementChild.remove();
    setTimeout(() => el.remove(), 4000);
  });
})();
