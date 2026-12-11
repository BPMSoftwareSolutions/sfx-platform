// @ts-check
/**
 * A part's picture, wherever it is drawn: the picture its data names by asset id (an `art`, one of data/art.json's pictures, its file kept
 * under art/ and served by both clients), else its glyph. A product's logo stands on a plate that sets it off (light behind a dark mark, dark
 * behind a light one) and is named by its product; an estate provider's emblem and a crafted tile are their own medallions. Nothing here
 * names an asset.
 *
 *   picSvg(D, art, glyph, x, y, size, cls)   in a drawing
 *   picHtml(D, art, glyph, cls)              in the lens, a tile or a popup
 *   artWord(D, art)                          what the picture shows: a logo's product, else as its catalog describes it ('' with no picture)
 *   rowTile(t, v)                            a tile that names parts, as a row of their icons, each a link with its popup
 *   picChoices(S, D, name, opts)             a row of choices, each with its picture when it names one
 *
 * Adopted from the API catalogue maintenance design (sfx-website designs/api-catalogue-maintenance/js/art.js, at the revision the adoption
 * commit names). Its departure: a picture is data/art.json's, its URL the file both clients serve.
 */
import { glyph } from '../../workbench/js/draw.js';
import { btn, icon } from '../../workbench/js/lens.js';
import { esc } from '../../sej/js/draw.js';

/** @param {any} D @param {string | undefined | null} id @returns {{ kind: string, description: string, url: string, name?: string, plate?: string } | null} */
export const artOf = (D, id) => { const p = id ? D.art?.pictures?.[id] : null; return p ? { ...p, url: `/circuit/api-catalogue/${p.file}` } : null; };

/** @param {any} D @param {string | undefined | null} art @param {string} g @param {number} x @param {number} y @param {number} size @param {string} [cls] */
export function picSvg(D, art, g, x, y, size, cls = 'chip-g') {
  const A = artOf(D, art);
  if (!A) return glyph(g, x, y, size, cls);
  if (A.kind === 'mark') return `<rect class="art-plate p-${A.plate}" x="${x - 3}" y="${y - 3}" width="${size + 6}" height="${size + 6}" rx="7"/><image class="art-img" href="${esc(A.url)}" x="${x}" y="${y}" width="${size}" height="${size}"/>`;
  return `<image class="art-img" href="${esc(A.url)}" x="${x - 4}" y="${y - 4}" width="${size + 8}" height="${size + 8}"/>`;
}

/** @param {any} D @param {string | undefined | null} art @param {string} g @param {string} [cls] */
export function picHtml(D, art, g, cls = '') {
  const A = artOf(D, art);
  return A ? `<img class="art-pic a-${A.kind}${A.plate ? ` p-${A.plate}` : ''}${cls ? ` ${cls}` : ''}" alt="" src="${esc(A.url)}">` : icon(g, cls);
}

/** @param {any} D @param {string | undefined | null} art */
export const artWord = (D, art) => { const A = artOf(D, art); return A ? A.name ?? A.description : ''; };

/**
 * A tile that names parts, as a row of icons (the guides): each part its own picture, with a count where it has one, a link to the part, and on
 * hover or focus a popup saying what it indicates. @param {string} t
 * @param {{ word: string, glyph: string, tone?: string, sub?: string, items: { id: string, pic: string, word: string, pop: string, em?: string, n?: number, tone?: string, go: any }[] }} v
 */
export function rowTile(t, v) {
  const items = v.items.map((x) => btn(`ico:${t}:${x.id}`, x.go, `${x.pic}${x.n != null ? `<i class="gp-ico-n">${x.n}</i>` : ''}<span class="pop" role="tooltip"><b>${esc(x.word)}</b><span>${esc(x.pop)}</span>${x.em ? `<em>${esc(x.em)}</em>` : ''}</span>`, `gp-ico tone-${x.tone ?? 'plain'}`)).join('');
  return `<div class="tile gp-row tone-${v.tone ?? 'plain'}" data-t="tile:${esc(t)}">${icon(v.glyph, `tone-${v.tone ?? 'plain'}`)}<span class="tile-l">${esc(v.word)}</span><span class="gp-icos">${items}</span>${v.sub ? `<small class="tile-s">${esc(v.sub)}</small>` : ''}</div>`;
}

/**
 * A row of choices, as the circuit maintenance design's own, each choice with the picture it names (a product's logo) before its words.
 * @param {any} S @param {any} D @param {string} name @param {{ value: any, word: string, art?: string }[]} opts
 */
export const picChoices = (S, D, name, opts) => `<div class="opts" role="radiogroup">${opts.map((o) => btn(`opt:${name}:${o.value}`, { opt: { name, value: o.value } }, `${o.art ? picHtml(D, o.art, 'sliders') : ''}<span>${esc(o.word)}</span>`, `opt${S.form[name] === o.value ? ' on' : ''}`)).join('')}</div>`;
