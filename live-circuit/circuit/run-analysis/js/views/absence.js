// @ts-check
/**
 * A read that has not answered, drawn as itself where its answer would stand: still reading; not available yet, when the API capability
 * catalogue does not publish its command (with what follows once it does), or when its command answers that the identity database does
 * not keep what was asked for yet (with the need that makes it); refused, with the code it answered and a way to read it again;
 * or an answer that departs from its contract, with its first departure. Never an empty pane, and never a guess.
 */
import { icon, btn, word } from '../ui.js';
import { esc } from '../../../sej/js/draw.js';

/** @param {any} D @param {{ state: string, id?: string, code?: string, first?: string, key?: string, need?: string }} a */
export function absence(D, a) {
  if (a.state === 'reading') return `<div class="absent reading" role="status">${icon('hourglass')}<span>${esc(word(D, 'platform.reading'))}</span></div>`;
  const command = a.id ?? '';
  if (a.state === 'absent' && a.need) return `<div class="absent" role="status" data-t="absent:${esc(command)}:${esc(a.need)}">${icon('hourglass')}<b>${esc(word(D, 'platform.absent'))}</b><span>${esc(D.surface.platform.unheld[a.need] ?? a.need)}</span></div>`;
  if (a.state === 'absent') return `<div class="absent" role="status" data-t="absent:${esc(command)}">${icon('hourglass')}<b>${esc(word(D, 'platform.absent'))}</b><span>${esc(word(D, 'platform.absentAbout', { command, why: D.surface.platform.why[command] ?? '' }))}</span></div>`;
  const again = a.key ? btn(`reread:${command}`, { reread: a.key }, `${icon('refresh')}<span>${esc(word(D, 'platform.reread'))}</span>`, 'tb sm') : '';
  if (a.state === 'departs') return `<div class="absent bad" role="alert">${icon('alert')}<span>${esc(word(D, 'platform.departs', { command, first: a.first ?? '' }))}</span>${again}</div>`;
  return `<div class="absent bad" role="alert">${icon('alert')}<span>${esc(word(D, 'platform.refused', { command, code: a.code ?? '' }))}</span>${again}</div>`;
}
