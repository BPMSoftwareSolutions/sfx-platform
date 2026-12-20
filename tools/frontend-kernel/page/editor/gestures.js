// Qualification in Chromium. Replay the same coordinates against the
// unconverted entry and the actual node-page reading at the same viewport.
const frame = document.querySelector('iframe');
const report = text => {
  const line = document.createElement('p');
  line.textContent = text;
  document.querySelector('output').append(line);
};

async function exercise(path) {
  await new Promise(resolve => { frame.onload = resolve; frame.src = path; });
  const win = frame.contentWindow, doc = win.document;
  const board = doc.querySelector('svg'), outputs = [];
  if (!board) throw Error(path + ' did not initialize');
  // Synthetic pointers have no OS capture. Check the capture request and
  // deliver its subsequent samples to the owner. Test native capture by hand.
  const captures = [];
  board.setPointerCapture = id => captures.push(id);
  const item = name => board.querySelector('[data-name="' + name + '"]');
  const button = name => [...doc.querySelectorAll('button')].find(b => b.textContent === name).click();
  const point = (type, x, y, id = 1) => {
    const m = board.getScreenCTM();
    const p = {clientX:m.e + x * m.a, clientY:m.f + y * m.d, pointerId:id, bubbles:true, button:0 };
    const target = type === 'pointerdown' ? doc.elementFromPoint(p.clientX, p.clientY) : board;
    target.dispatchEvent(new win.PointerEvent(type, p));
  };
  const position = name => {
    const a = board.getScreenCTM(), b = item(name).getScreenCTM();
    return [Math.round((b.e - a.e) / a.a), Math.round((b.f - a.f) / a.d)];
  };
  const check = (name, ok) => {
    if (!ok) throw Error(path + ' failed ' + name);
    outputs.push({ name, svg:board.outerHTML, captures:captures.slice() });
  };
  check('initial selection', !!item('Rectangle 1') && !!item('Container 1'));
  point('pointerdown', 92, 89);
  point('pointermove', 250, 201, 2);
  check('second pointer ignored', position('Rectangle 1').join() === '84,85');
  point('pointermove', 568, 167);
  check('grab offset', position('Rectangle 1').join() === '560,163');
  point('pointerup', 568, 167);
  check('drop in container', item('Rectangle 1').parentElement === item('Container 1'));
  point('pointerdown', 490, 62);
  point('pointermove', 446, 112);
  point('pointerup', 446, 112);
  check('move contents together', position('Rectangle 1').join() === '516,213');
  point('pointerdown', 516, 213);
  point('pointermove', 145, 280);
  point('pointercancel', 145, 280);
  check('cancel restores membership and position', item('Rectangle 1').parentElement === item('Container 1') &&
    position('Rectangle 1').join() === '516,213');
  point('pointerdown', 516, 213);
  point('pointermove', 112, 240);
  point('pointerup', 112, 240);
  check('drop on canvas', item('Rectangle 1').parentElement.id === 'shapes' && position('Rectangle 1').join() === '112,240');
  button('Paint it red');
  button('Move right');
  check('controls apply to selection', item('Rectangle 1').firstElementChild.getAttribute('fill') === 'red' &&
    position('Rectangle 1').join() === '132,240');
  for (const [i, kind] of ['Rectangle', 'Circle', 'Triangle', 'Diamond'].entries()) {
    button('+ ' + kind);
    check('add ' + kind, !!item(kind + ' ' + (i + 4)));
  }
  button('+ Container');
  check('add container', !!item('Container 2') && captures.length === 4);
  button('Paint it red');
  point('pointerdown', 310, 85);
  point('pointermove', 255, 150);
  point('pointerup', 255, 150);
  check('a painted drop target keeps its fill', item('Container 2').firstElementChild.getAttribute('fill') === 'red' &&
    item('Diamond 3').parentElement === item('Container 2'));
  // The label owns the top of the container. A drop near it is clamped
  // to y = 186 - 32 so the shape stays below it.
  check('drop clears the header', position('Diamond 3').join() === '255,154');
  for (let i = 0; i < 6; i++) button('Move right');
  check('nudge respects container bounds', position('Diamond 3').join() === '290,154');
  point('pointerdown', 290, 154);
  point('pointermove', 512, 203);
  point('pointerup', 512, 203);
  check('transfer between containers', item('Diamond 3').parentElement === item('Container 1'));
  const snapshot = () => win.drawing('save');
  // Stack three containers and move a whole branch into a new parent.
  button('+ Container');
  point('pointerdown', 480, 130);
  point('pointermove', 106, 111);
  point('pointerup', 106, 111);
  check('container within a container', item('Container 3').parentElement === item('Container 2'));
  const drag = (name, dx, dy, stop = 'pointerup') => {
    const node = item(name), a = board.getScreenCTM(), b = node.getScreenCTM();
    const label = node.hasAttribute('data-container');
    const x = (b.e - a.e - (label ? 80 * b.a : 0)) / a.a;
    const y = (b.f - a.f - (label ? 88 * b.d : 0)) / a.d;
    point('pointerdown', x, y);
    point('pointermove', dx, dy);
    point(stop, dx, dy);
  };
  drag('Container 2', 441, 129);
  check('three levels', item('Container 2').parentElement === item('Container 1') &&
    item('Container 2').contains(item('Container 3')));
  const [cx,cy] = position('Container 3');
  drag('Triangle 6', cx, cy);
  check('deepest drop target', item('Triangle 6').parentElement === item('Container 3'));
  const start = position('Triangle 6');
  drag('Container 1', 416, 125);
  check('descendants move together', position('Triangle 6').join() === [start[0] - 28, start[1] + 11].join());
  drag('Container 3', 80, 120, 'pointercancel');
  check('cancel restores nested branch', item('Container 3').parentElement === item('Container 2'));
  const saved = snapshot();
  check('save ordered drawing', saved.length === 10 && saved.some(r => r[1] === 'Triangle 6' && r[2] === 'Container 3'));
  drag('Container 3', 110, 120);
  check('lift whole group to canvas', item('Container 3').parentElement.id === 'containers' &&
    item('Container 3').contains(item('Triangle 6')) && item('Container 3').getScreenCTM().a === board.getScreenCTM().a);
  button('+ Rectangle');
  check('restore nested drawing', win.drawing('open', saved) === true &&
    JSON.stringify(snapshot()) === JSON.stringify(saved) && item('Container 2').firstElementChild.getAttribute('fill') === 'red');
  button('+ Diamond');
  button('+ Container');
  check('continue after opening', !!item('Diamond 8') && !!item('Container 4'));
  const full = Array.from({ length:64 }, (_,i) => ['Container', 'Container ' + (i+1), '', 200, 160, '#deebfb', i === 0]);
  check('restore a full drawing', win.drawing('open', full) && JSON.stringify(snapshot()) === JSON.stringify(full));
  button('+ Diamond');
  check('refuse creation beyond capacity', !item('Diamond 1'));
  return outputs;
}

try {
  const original = await exercise('/original.html');
  const converted = await exercise('/converted.html');
  for (const [i, result] of original.entries()) {
    if (JSON.stringify(result) !== JSON.stringify(converted[i])) throw Error('Mismatch in ' + result.name);
    report(result.name + ' — match');
  }
  report(original.length + ' matching observations');
} catch (error) { report(String(error) + ' in ' + frame.src); }
