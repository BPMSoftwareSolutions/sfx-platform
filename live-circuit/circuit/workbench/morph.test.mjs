// Drawing a state in place keeps what the person typed: a field takes the value the new drawing gives it, whatever
// the drawing moved to get there. Held in a real DOM (Chromium, through the desktop's Playwright), as each page draws.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '../../../desktop/node_modules/playwright/index.mjs';

const source = (await readFile(new URL('./js/morph.js', import.meta.url), 'utf8')).replace(/^export /gm, '');

/** Draw `from`, let the person do `act` in the page, draw `to` in place, and say what the field holds. */
async function drawn(page, from, act, to) {
  return page.evaluate(({ from, act, to }) => {
    const app = document.getElementById('app');
    app.innerHTML = from;
    const field = app.querySelector('[data-form]');
    new Function('field', act)(field);
    // eslint-disable-next-line no-undef
    morph(app, to);
    const now = app.querySelector('[data-form]');
    return { kept: now === field, value: now.value };
  }, { from, act, to });
}

test('a field keeps the value its new drawing gives it', async (t) => {
  const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent('<div id="app"></div>');
  await page.addScriptTag({ content: source });

  await t.test('the first key typed into an empty editor stays', async () => {
    assert.deepEqual(await drawn(page, '<textarea data-form="sql"></textarea>', "field.value = 'S'", '<textarea data-form="sql">S</textarea>'), { kept: true, value: 'S' });
  });
  await t.test('every key after it stays', async () => {
    assert.deepEqual(await drawn(page, '<textarea data-form="sql">S</textarea>', "field.value = 'SE'", '<textarea data-form="sql">SE</textarea>'), { kept: true, value: 'SE' });
  });
  await t.test('an editor emptied stays empty', async () => {
    assert.deepEqual(await drawn(page, '<textarea data-form="sql">S</textarea>', "field.value = ''", '<textarea data-form="sql"></textarea>'), { kept: true, value: '' });
  });
  await t.test('a choice drawn with its first options holds the one chosen', async () => {
    assert.deepEqual(await drawn(page, '<select data-form="db"></select>', '', '<select data-form="db"><option value="estate">estate</option><option value="identity" selected>identity</option></select>'), { kept: true, value: 'identity' });
  });
  await t.test('a field typed into keeps its value', async () => {
    assert.deepEqual(await drawn(page, '<input data-form="filter" value="">', "field.value = 'usp'", '<input data-form="filter" value="usp">'), { kept: true, value: 'usp' });
  });
  await t.test('a field only the typing holds (data-typed-only) keeps what was typed, though its drawing gives it nothing, and never as markup', async () => {
    const field = '<input type="password" data-form="secret" data-typed-only>', typed = 'k3y';
    const got = await drawn(page, field, `field.value = '${typed}'`, field);
    const markup = await page.evaluate(() => document.getElementById('app').innerHTML);
    assert.deepEqual({ ...got, inMarkup: markup.includes(typed) }, { kept: true, value: typed, inMarkup: false });
  });
});
