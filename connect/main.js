'use strict';
/* CONNECT: wiring. One click handler for everything with data-a, one input handler for data-i, one change handler for data-c. */
document.addEventListener('click', e => { const t = e.target.closest('[data-a]'); if (!t || t.disabled || t.getAttribute('aria-disabled') === 'true') return; const f = A[t.dataset.a]; if (f) f(t.dataset, t, e) });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && SHEET) { closeSheet(); return }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('div[data-a][role=button]')) { e.preventDefault(); e.target.click() }
});
document.addEventListener('input', e => { const t = e.target.closest('[data-i]'); if (t && I[t.dataset.i] && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) I[t.dataset.i](t.value, t) });
document.addEventListener('change', e => { const t = e.target.closest('[data-c]'); if (t && CHG[t.dataset.c]) CHG[t.dataset.c](t) });
window.addEventListener('error', e => { console.error('connect error', e.message) });
(async () => {
  await boot(); applyEnv(); render();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => { });
})();
