const nav = document.getElementById('web-nav'), menu = document.querySelector('.menu-toggle');
menu?.addEventListener('click', () => {
  const open = menu.getAttribute('aria-expanded') !== 'true';
  menu.setAttribute('aria-expanded', String(open)); nav.toggleAttribute('data-open', open);
});
nav?.addEventListener('keydown', event => { if (event.key === 'Escape') { menu.setAttribute('aria-expanded', 'false'); nav.removeAttribute('data-open'); menu.focus(); } });
document.querySelectorAll('[data-workspace]').forEach(node => { node.textContent = location.host; });
document.querySelectorAll('[data-reveal]').forEach(button => button.addEventListener('click', () => {
  const input = document.getElementById(button.dataset.reveal), show = input.type === 'password';
  input.type = show ? 'text' : 'password'; button.textContent = show ? 'Hide' : 'Show';
  button.setAttribute('aria-pressed', String(show));
  button.setAttribute('aria-label', (show ? 'Hide ' : 'Show ') + document.querySelector('label[for="' + input.id + '"]').textContent.toLowerCase());
}));
export function clearSecrets() {
  document.querySelectorAll('[autocomplete="current-password"], [autocomplete="new-password"]').forEach(input => { input.value = ''; input.type = 'password'; });
  document.querySelectorAll('[data-reveal]').forEach(button => { button.textContent = 'Show'; button.setAttribute('aria-pressed','false'); button.setAttribute('aria-label','Show ' + document.querySelector('label[for="' + button.dataset.reveal + '"]').textContent.toLowerCase()); });
}
window.addEventListener('pagehide', clearSecrets);
window.addEventListener('pageshow', event => { if (event.persisted) { clearSecrets(); location.reload(); } });

