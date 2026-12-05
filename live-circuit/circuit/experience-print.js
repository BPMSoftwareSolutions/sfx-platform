// Both the print dialog and the offline PDFCraft exporter use the completed playback.
// Build a separate drawing so printing cannot seek or restart the shared observer.
import { block, withBlocks } from './console-blocks.js';
import { blocks, sizes, K, W } from './experience-data.js';
import { shown } from './experience-values.js';

const words = W.export;
function add(parent, tag, text, cls) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  parent.append(node);
  return node;
}

// A card or region may span sheets. Keep its panels, individual tiles and labels whole.
// Merge overlapping spans first so a cut moved upwards never lands inside the other column.
export function sheets(stage) {
  const [, , width, height] = stage.box.split(/\s+/).map(Number);
  const limit = Math.floor(width * 0.63);
  const cards = stage.frames.filter(f => f.class === 'cx-card');
  const spans = [
    ...cards.filter(f => f.h < limit),
    ...stage.frames.filter(f => f.class === 'cx-region').map(f => {
      const panel = stage.frames.find(p => p.class === 'cx-panel' && p.y > f.y && p.y < f.y + f.h);
      return { y: f.y, h: panel ? panel.y - f.y - 6 : 0 };
    }).filter(f => f.h > 0 && f.h < limit),
    ...stage.frames.filter(f => /^(cx-panel|cx-tile|cx-end|cx-stage)\b/.test(f.class) && f.h < limit),
    ...stage.values, ...stage.marks.map(m => ({ y: m.y, h: m.size })),
    ...stage.words.map(w => ({ y: w.y - w.size, h: w.size * 1.3 })),
    ...stage.rings.map(r => ({ y: r.cy - r.r, h: r.r * 2 }))
  ].map(f => [f.y - 2, f.y + f.h + 2]).sort((a,b) => a[0] - b[0]);
  const groups = [];
  for (const [a,b] of spans) {
    const last = groups.at(-1);
    if (last && a < last[1]) last[1] = Math.max(last[1], b);
    else groups.push([a,b]);
  }
  const pages = [];
  for (let top = 0; top < height;) {
    let end = Math.min(height, top + limit);
    const crossing = groups.find(([a,b]) => a < end && end < b);
    if (crossing) end = crossing[0] > top ? crossing[0] : Math.min(height, crossing[1]);
    pages.push({ top, end, width });
    top = end;
  }
  return pages;
}

// Hover and focus are unavailable on paper. Retain each popup's testimony, omitting
// the instruction to open another view.
function details(host, hits) {
  const rows = hits.filter(h => h.pop?.words?.length);
  if (!rows.length) return;
  const section = add(host, 'section', null, 'xp-appendix');
  add(section, 'h1', words.details);
  const body = add(add(section, 'table', null, 'cx-table'), 'tbody');
  for (const hit of rows) {
    const lines = hit.pop.words.filter(w => !w.class.includes('cx-pop-open'));
    const row = add(body, 'tr');
    add(row, 'td', lines.filter(w => w.class.includes('cx-pop-head')).map(w => w.text).join(' ') || hit.label);
    add(row, 'td', lines.filter(w => !w.class.includes('cx-pop-head')).map(w => w.text).join(' '));
  }
}

function register(host, executions) {
  const section = add(host, 'section', null, 'xp-appendix');
  add(section, 'h1', words.executions);
  const table = add(section, 'table', null, 'cx-table');
  const head = add(add(table, 'thead'), 'tr');
  for (const label of [words.capability, words.operation, words.outcome, words.start, words.duration]) add(head, 'th', label);
  const body = add(table, 'tbody');
  const seconds = ms => ms == null ? words.unavailable : (ms / 1000).toFixed(3);
  for (const x of executions) {
    const row = add(body, 'tr');
    for (const value of [x.capability, x.by ?? '—', x.variant ?? x.disposition ?? words.unavailable,
      seconds(x.admitted), seconds(x.returned == null || x.admitted == null ? null : x.returned - x.admitted)]) add(row, 'td', value);
  }
}

export async function paper(doc) {
  const { playback: stage, values, evidence } = doc.layers;
  const host = add(document.body, 'article', null, 'xp-surface xp-paper');
  host.dataset.theme = 'light';
  try {
    const source = add(host, 'div', null, 'xp-original');
    withBlocks({ blocks, sizes }, () => block(source, 'stage', {
      label: stage.label, drawing: stage, live: shown(values), words: K.words
    }));
    const svg = source.querySelector('svg.cx-svg');
    svg.querySelector('.cx-hits')?.remove();
    for (const a of svg.querySelectorAll('animate')) {
      const final = a.getAttribute('values')?.split(';').at(-1) ?? a.getAttribute('to');
      if (final != null) a.parentElement.setAttribute(a.getAttribute('attributeName'), final);
      a.remove();
    }
    await document.fonts.ready;
    await Promise.all([...source.querySelectorAll('img')].map(img => img.decode()));
    const appendix = document.createDocumentFragment();
    for (const box of svg.querySelectorAll('.cx-value')) {
      const value = box.querySelector('.cx-val-v');
      if (!value) continue;
      const hidden = box.getAttribute('visibility') === 'hidden';
      const overflow = [value, ...value.querySelectorAll('.cx-tw')].some(n =>
        n.scrollHeight > n.clientHeight + 1 || n.scrollWidth > n.clientWidth + 1);
      if (!hidden && !overflow) continue;
      const section = add(appendix, 'section', null, 'xp-appendix xp-detail');
      if (value.closest('.cx-as-document')) section.classList.add('xp-document');
      add(section, 'h1', box.querySelector('.cx-val-label')?.textContent);
      const body = add(section, 'div', null, 'xp-content');
      body.append(...value.cloneNode(true).childNodes);
      if (hidden) continue;
      // Keep the chart in its panel. For a long document, show only complete
      // paragraphs or rows in the preview and let the appendix flow across pages.
      const chart = value.querySelector('.cx-ch');
      if (chart) value.replaceChildren(chart);
      const note = add(value, 'div', words.continued, 'xp-more');
      if (!chart) {
        const content = value.querySelector('.cx-doc');
        if (!content) value.replaceChildren(note);
        while (content?.lastElementChild && value.scrollHeight > value.clientHeight + 1) {
          const last = content.lastElementChild, rows = last.querySelectorAll('tbody tr');
          if (rows.length > 1) rows[rows.length - 1].remove();
          else last.remove();
        }
      }
    }
    const pages = sheets(stage);
    // Measure once. Cloning the entire report for every sheet can exhaust the
    // renderer on long runs, especially when the desktop shell prepares its copy.
    const bounds = svg.getBoundingClientRect(), scale = svg.viewBox.baseVal.width / bounds.width;
    const layers = [...svg.children].map(group => ({
      group, items: [...group.children].map(node => {
        const rect = node.getBoundingClientRect();
        return { node, y: (rect.top - bounds.top) * scale, bottom: (rect.bottom - bounds.top) * scale };
      })
    }));
    for (const [i, { top, end, width }] of pages.entries()) {
      const page = add(host, 'section', null, 'xp-sheet');
      const heading = add(page, 'header');
      add(heading, 'strong', words.paperTitle);
      add(heading, 'span', stage.label);
      add(heading, 'span', doc.run.id);
      add(heading, 'b', (i + 1) + ' / ' + pages.length);
      const drawing = svg.cloneNode(false);
      drawing.setAttribute('viewBox', [0, top, width, end - top].join(' '));
      drawing.setAttribute('preserveAspectRatio', 'xMidYMin meet');
      for (const { group, items } of layers) {
        const copy = group.cloneNode(false);
        for (const { node, y, bottom } of items) {
          if (bottom >= top && y < end) copy.append(node.cloneNode(true));
        }
        drawing.append(copy);
      }
      page.append(drawing);
    }
    source.remove();
    host.append(appendix);
    details(host, stage.hits);
    register(host, evidence.executions);
    await Promise.all([...host.querySelectorAll('img')].map(img => img.decode()));
    return host;
  } catch (error) {
    host.remove();
    throw error;
  }
}

export async function printExperience(doc) {
  if (document.querySelector('.xp-paper')) return;
  const host = await paper(doc);
  // The packaged shell owns its save dialog. Its sandboxed frame never needs modal permissions.
  if (window.frameElement?.saveExperiencePdf) {
    try { await window.frameElement.saveExperiencePdf(host, doc.run.short); }
    finally { host.remove(); }
    return;
  }
  const title = document.title;
  const restore = () => { host.remove(); document.title = title; window.removeEventListener('afterprint', restore); };
  document.title = words.paperTitle + ' ' + doc.run.short;
  window.addEventListener('afterprint', restore);
  try { window.print(); } catch (error) { restore(); throw error; }
}
