// Shared web/native qualification of the actual Estate replay controls.
import assert from 'node:assert/strict';
export async function verifyEstatePlayback(estate, screenshot) {
  const circuit = estate.locator('.estate-circuit');
  await estate.getByRole('button', { name: 'Replay run', exact: true }).click();
  await circuit.locator(':scope[data-playback="true"]').waitFor();
  const seek = estate.getByRole('slider', { name: 'Playback position' });
  await seek.fill('0');
  await circuit.locator(':scope[data-replay-position="0"][data-replay-paused="true"]').waitFor();
  assert.equal(await estate.locator('.estate-circuit > .nested-execution .deck-image:visible').count(), 0, 'Replay cannot show future child execution');
  await estate.getByRole('button', { name: 'Step', exact: true }).click();
  await circuit.locator(':scope:not([data-replay-position="0"])').waitFor();
  assert(Number(await seek.inputValue()) > 0, 'Step advances captured evidence');
  await estate.getByRole('combobox', { name: 'Playback speed' }).selectOption('2');
  await estate.getByRole('button', { name: 'Resume replay', exact: true }).click();
  await estate.getByRole('button', { name: 'Pause replay', exact: true }).click();
  await seek.fill(await seek.getAttribute('max'));
  await estate.locator('.estate-playback-status').filter({ hasText: 'Finished' }).waitFor();
  await estate.locator('.estate-circuit > .nested-execution .deck-image').first().waitFor();
  await screenshot('09-playback-complete');
  await seek.fill('0');
  await circuit.locator(':scope[data-replay-position="0"]').waitFor();
  assert.equal(await estate.locator('.estate-circuit > .nested-execution .deck-image:visible').count(), 0, 'Backward seeking removes future child evidence');
  await screenshot('10-playback-start');
  await estate.getByRole('button', { name: 'Return to latest receipts', exact: true }).click();
  await circuit.locator(':scope[data-playback="false"]').waitFor();
  await estate.locator('.estate-circuit > .nested-execution .deck-image').first().waitFor();
}
