// Supplied only by the inspection browser. The gateway and desktop do not serve this module.
import { display } from './js/page.js';
import { beatsOf, seek } from './js/view.js';
let loaded;
export async function show({ bundle, scene, beat }) {
  loaded ??= fetch(bundle).then(r => r.json());
  const D = await loaded;
  const end = beatsOf(D.scenes[scene]).findIndex(b => b.chapter + '/' + b.id === beat);
  if (end < 0) throw Error(beat);
  display(D, seek(D, scene, end + 1));
}
