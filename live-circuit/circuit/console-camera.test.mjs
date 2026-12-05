// The person's camera over a circuit, from the contracts first: the views contract (views.json camera) says which looks
// hold one and how it moves; the camera block (blocks/camera.json) says what its controls take, full screen in every
// look among them; console.json says them.
// Every expectation is read from that data. The camera module is imported here, not statically, so that each rule
// fails on its own while the module is missing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { V, C, blocks, contracts, iconNames } from './console-data.js';
import { problems } from './contract-check.js';

const camera = await import('./console-camera.js').catch(error => ({ error }));
const views = contracts.get('contracts/views.schema.json');
const near = (a, b, label, eps = 1e-9) => assert(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${label}: ${a} is not ${b}`);
const fill = (word, values) => word.replace(/\{(\w+)\}/g, (_, k) => String(values[k]));
const withView = (look, view) => ({ ...V, views: { ...V.views, [look]: view } });
const MEMBERS = ['least', 'most', 'step', 'wheel', 'pan'];

test('the scenario circuit blueprint and the estate hold a camera, and the views contract requires one of each', () => {
  for (const look of ['wide', 'estate']) {
    const held = V.views[look].camera;
    assert(held, look + ' declares its camera');
    const { camera: _, ...without } = V.views[look];
    assert.notDeepEqual(problems(views, withView(look, without)), [], look + ' without its camera is refused');
    for (const member of MEMBERS) {
      const { [member]: __, ...less } = held;
      assert.notDeepEqual(problems(views, withView(look, { ...V.views[look], camera: less })), [], look + ' camera without ' + member + ' is refused');
    }
    assert.notDeepEqual(problems(views, withView(look, { ...V.views[look], camera: { ...held, least: 1.5 } })), [], 'a least above the fitted drawing is refused');
    assert.notDeepEqual(problems(views, withView(look, { ...V.views[look], camera: { ...held, most: 0.5 } })), [], 'a most below the fitted drawing is refused');
    assert.notDeepEqual(problems(views, withView(look, { ...V.views[look], camera: { ...held, step: 1 } })), [], 'a step that does not zoom is refused');
  }
  // The other looks fit their drawing to the canvas and hold no camera.
  for (const look of ['blueprint', 'node', 'language']) assert.equal(V.views[look].camera, undefined, look + ' holds no camera');
});

test('the scenario circuit blueprint stands at one scale at most, and the views contract requires it', () => {
  assert(V.views.wide.scale > 0, 'wide declares its scale');
  const { scale: _, ...without } = V.views.wide;
  assert.notDeepEqual(problems(views, withView('wide', without)), [], 'wide without its scale is refused');
});

const P = V.views.estate.camera, box = { x: -40, y: 10, w: 4000, h: 2250 };

test('a camera starts as the drawing fitted to the canvas, and shows its own box', () => {
  assert.equal(camera.error, undefined, String(camera.error));
  const c = camera.cameraOf(box);
  assert.equal(camera.zoomOf(c), 1);
  assert.deepEqual(camera.boxOf(camera.viewBox(c)), box, 'the view box the drawing takes is the camera\'s box');
  assert.deepEqual(camera.boxOf('-40 10 4000 2250'), box);
  assert.equal(camera.boxOf('none'), null);
});

test('zoom in and out by the view\'s step about a point, which stays where it stood', () => {
  assert.equal(camera.error, undefined, String(camera.error));
  const c = camera.cameraOf(box), at = { x: 1000, y: 600 };
  const z = camera.zoomed(c, P.step, at, P);
  near(camera.zoomOf(z), P.step, 'zoom in multiplies the zoom by the step');
  near(z.w / z.h, c.w / c.h, 'the box keeps its shape');
  // The point keeps its place in the box, so it stays under the pointer on the canvas.
  near((at.x - z.x) / z.w, (at.x - c.x) / c.w, 'the point keeps its place across');
  near((at.y - z.y) / z.h, (at.y - c.y) / c.h, 'the point keeps its place down');
  const back = camera.zoomed(z, 1 / P.step, at, P);
  for (const k of ['x', 'y', 'w', 'h']) near(back[k], c[k], 'zoom out undoes zoom in: ' + k, 1e-9);
});

test('zoom holds within the view\'s least and most, as shares of the drawing fitted to the canvas', () => {
  assert.equal(camera.error, undefined, String(camera.error));
  let c = camera.cameraOf(box);
  for (let i = 0; i < 80; i++) c = camera.zoomed(c, P.step, { x: 0, y: 0 }, P);
  near(camera.zoomOf(c), P.most, 'zoomed in as far as it goes');
  for (let i = 0; i < 80; i++) c = camera.zoomed(c, 1 / P.step, { x: 0, y: 0 }, P);
  near(camera.zoomOf(c), P.least, 'zoomed out as far as it goes');
});

test('the wheel turned up zooms in and turned down zooms out, at the view\'s rate', () => {
  assert.equal(camera.error, undefined, String(camera.error));
  near(camera.wheel(-100, P), Math.exp(P.wheel * 100), 'up');
  near(camera.wheel(100, P), Math.exp(-P.wheel * 100), 'down');
  assert.equal(camera.wheel(0, P), 1);
});

test('a pan moves the camera by the drawing\'s units and keeps its zoom', () => {
  assert.equal(camera.error, undefined, String(camera.error));
  const c = camera.zoomed(camera.cameraOf(box), P.step, { x: 0, y: 0 }, P), p = camera.panned(c, 120, -30);
  near(p.x, c.x + 120, 'across'); near(p.y, c.y - 30, 'down');
  near(camera.zoomOf(p), camera.zoomOf(c), 'its zoom');
  assert.deepEqual(p.base, c.base, 'its fitted box');
});

// What the console hands the camera block: the block's own slots, each control's fields among those it declares,
// every word the console's, every glyph the console's, and a control that cannot act saying why.
function holdsBlock(slots, label) {
  const spec = blocks.camera;
  assert(spec, 'the camera block is in the console');
  for (const [name, slot] of Object.entries(spec.slots)) if (slot.required) assert(slots[name] !== undefined, label + ': ' + name);
  for (const name of Object.keys(slots)) assert(spec.slots[name], label + ': the block takes ' + name);
  for (const c of slots.controls) {
    for (const field of Object.keys(c)) assert(spec.slots.controls.fields[field], label + ': a control takes ' + field);
    if (c.glyph) assert(iconNames.includes(c.glyph), label + ': ' + c.glyph + ' is a console glyph');
  }
}
const control = (slots, name) => slots.controls.find(c => c.name === name);

// The window allows full screen and the canvas is not on it.
const SCREEN = { able: true, full: false };

test('the camera block is given its controls in the console\'s words, each that cannot act saying why', () => {
  assert.equal(camera.error, undefined, String(camera.error));
  const W = C.words, c = camera.cameraOf(box);
  const fitted = camera.cameraSlots(null, P, { drawn: true, screen: SCREEN });
  holdsBlock(fitted, 'fitted');
  assert.equal(fitted.label, W['camera-label']);
  assert.deepEqual(fitted.controls.map(x => x.name), ['out', 'zoom', 'in', 'fit', 'screen'], 'zoom out, the zoom, zoom in, fit, full screen');
  assert.equal(control(fitted, 'zoom').text, fill(W['camera-zoom'], { n: 100 }), 'fitted is the whole drawing');
  assert.equal(control(fitted, 'fit').why, W['camera-fitted'], 'fit says the drawing already fits');
  assert.equal(control(fitted, 'in').why, undefined);
  assert.equal(control(fitted, 'out').why, undefined);
  const zoomed = camera.cameraSlots(camera.zoomed(c, P.step, { x: 0, y: 0 }, P), P, { drawn: true, screen: SCREEN });
  holdsBlock(zoomed, 'zoomed');
  assert.equal(control(zoomed, 'zoom').text, fill(W['camera-zoom'], { n: Math.round(P.step * 100) }));
  assert.equal(control(zoomed, 'fit').why, undefined, 'a held camera fits again');
  let most = c, least = c;
  for (let i = 0; i < 80; i++) { most = camera.zoomed(most, P.step, { x: 0, y: 0 }, P); least = camera.zoomed(least, 1 / P.step, { x: 0, y: 0 }, P); }
  assert.equal(control(camera.cameraSlots(most, P, { drawn: true, screen: SCREEN }), 'in').why, W['camera-most']);
  assert.equal(control(camera.cameraSlots(least, P, { drawn: true, screen: SCREEN }), 'out').why, W['camera-least']);
  const waiting = camera.cameraSlots(null, P, { drawn: false, screen: SCREEN });
  holdsBlock(waiting, 'waiting');
  for (const name of ['out', 'in', 'fit']) assert.equal(control(waiting, name).why, W['camera-waiting'], name + ' waits for a drawing');
  for (const word of ['camera-label', 'camera-label-screen', 'camera-hint', 'camera-zoom', 'camera-zoom-about', 'camera-out', 'camera-in', 'camera-fit',
    'camera-out-about', 'camera-in-about', 'camera-fit-about', 'camera-fitted', 'camera-least', 'camera-most', 'camera-waiting', 'camera-screen',
    'camera-screen-about', 'camera-windowed', 'camera-windowed-about', 'camera-screen-unavailable', 'camera-screen-refused'])
    assert(W[word], word + ' is in the console\'s words');
});

// Full screen, in every look and the estate home's: the canvas and its controls alone on the screen. The camera block
// offers it after the camera's own controls where the look holds a camera, and alone where it holds none. It does not
// wait for a drawing: the estate home may stand on the screen before its first run arrives.
test('every look offers full screen, after the camera\'s controls where it holds one and alone where it holds none', () => {
  assert.equal(camera.error, undefined, String(camera.error));
  const W = C.words;
  for (const look of V.order) {
    const held = V.views[look].camera ?? null;
    for (const drawn of [true, false]) {
      const label = look + (drawn ? '' : ', before anything is drawn');
      const slots = camera.cameraSlots(null, held, { drawn, screen: SCREEN });
      holdsBlock(slots, label);
      assert.deepEqual(slots.controls.map(x => x.name), held ? ['out', 'zoom', 'in', 'fit', 'screen'] : ['screen'], label + ': its controls');
      assert.equal(slots.label, W[held ? 'camera-label' : 'camera-label-screen'], label + ': what its controls are');
      assert.equal(slots.hint, held ? W['camera-hint'] : undefined, label + ': the other ways to move a camera, where it holds one');
      const s = control(slots, 'screen');
      assert.deepEqual([s.glyph, s.text, s.about, s.why], ['expand', W['camera-screen'], W['camera-screen-about'], undefined], label + ': full screen');
    }
  }
});

test('on the screen the control leaves it, in the same place, and a window that does not allow it or refuses it says why', () => {
  assert.equal(camera.error, undefined, String(camera.error));
  const W = C.words;
  for (const held of [P, null]) {
    const label = held ? 'with a camera' : 'without a camera';
    const full = camera.cameraSlots(null, held, { drawn: true, screen: { able: true, full: true } });
    holdsBlock(full, label + ', full');
    assert.equal(control(full, 'screen'), undefined, label + ': full, it offers no full screen');
    const w = control(full, 'windowed');
    assert.deepEqual([w.glyph, w.text, w.about, w.why], ['collapse', W['camera-windowed'], W['camera-windowed-about'], undefined], label + ': it leaves full screen');
    assert.equal(full.controls.at(-1), w, label + ': where full screen stood');
    const unable = camera.cameraSlots(null, held, { drawn: true, screen: { able: false, full: false } });
    holdsBlock(unable, label + ', unable');
    assert.equal(control(unable, 'screen').why, W['camera-screen-unavailable'], label + ': a window that does not allow full screen says so');
    const reason = 'Permissions check failed';
    const refused = camera.cameraSlots(null, held, { drawn: true, screen: { able: true, full: false, refused: reason } });
    assert.equal(control(refused, 'screen').why, fill(W['camera-screen-refused'], { reason }), label + ': a refusal is said with its reason');
  }
});
