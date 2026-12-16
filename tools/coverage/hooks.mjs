/** The fields of a scene's act that name a target on the screen, as the design's map generator reads them. */
export const TARGETS = ['click', 'hover', 'type', 'select', 'choose', 'menu'];
/** The hooks an act names, as the map names them: each target, and what it pastes. @param {any} a */
export function hooksOf(a) {
  const out = TARGETS.filter((k) => typeof a[k] === 'string').map((k) => a[k]);
  if (typeof a.paste === 'string') out.push(a.paste);
  return out;
}
