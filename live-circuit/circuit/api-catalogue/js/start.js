// A missing module or rejected design contract must never leave the page
// indefinitely saying that it is opening.
import('./page.js').catch(error => {
  const message = document.getElementById('catalogue-start');
  if (message) {
    message.setAttribute('role', 'alert');
    const reload = document.createElement('a');
    reload.href = location.href;
    reload.textContent = 'Reload';
    message.replaceChildren('The API catalogue could not open. ', reload);
  }
  console.error(error);
});
