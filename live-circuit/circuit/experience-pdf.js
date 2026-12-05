// The browser lays out the artwork. PDFCraft creates the document locally.
import init, { Export } from './assets/pdfcraft.js';
import { paper } from './experience-print.js';
import { W } from './experience-data.js';

const svgNS = 'http://www.w3.org/2000/svg';
const pt = 72 / 96;
function svg(tag, attrs) {
  const node = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

async function local(url) {
  const target = new URL(url, import.meta.url);
  if (target.origin !== location.origin) throw Error('PDF_EXTERNAL_RESOURCE');
  const response = await fetch(target, { mode: 'same-origin', redirect: 'error' });
  if (!response.ok) throw Error(target.pathname);
  return response;
}

async function inlineImages(host) {
  const cache = new Map();
  for (const image of host.querySelectorAll('img,image')) {
    const key = image.localName === 'img' ? 'src' : 'href';
    const url = image.getAttribute(key);
    if (!url || url.startsWith('data:')) continue;
    if (!cache.has(url)) {
      const blob = await (await local(url)).blob();
      const reader = new FileReader();
      cache.set(url, await new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      }));
    }
    image.setAttribute(key, cache.get(url));
  }
}

// Measure wrapped text in the same layout as the artwork. Keep each visual
// line together for selection, and exclude text outside the stage viewBox.
function lines(section, bounds) {
  const result = [], range = document.createRange();
  const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode, parent = node.parentElement;
    if (!node.data.trim() || parent.closest('defs,title,style,script') ||
        getComputedStyle(parent).visibility !== 'visible') continue;
    let line;
    for (const match of node.data.matchAll(/\S+/gu)) {
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      const r = range.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom <= bounds.top || r.top >= bounds.bottom) continue;
      if (line && Math.abs(line.y - (r.top - bounds.top)) < 1) {
        line.text += ' ' + match[0];
        line.w = r.right - bounds.left - line.x;
      } else {
        line = { x:r.left - bounds.left, y:r.top - bounds.top, w:r.width, h:r.height, text:match[0] };
        result.push(line);
      }
    }
  }
  return result;
}

function* slices(section, height, limit, text) {
  const offset = section.getBoundingClientRect().top;
  // Round both edges identically so adjacent table rows share a valid cut.
  const spans = text.map(l => [Math.round(l.y), Math.round(l.y + l.h)]);
  for (const node of section.querySelectorAll('tr,h1,.cx-ch,.cx-li,.cx-h1,.cx-h2,.cx-h3,.cx-h4')) {
    const r = node.getBoundingClientRect();
    const extra = node.matches('h1,.cx-h1,.cx-h2,.cx-h3,.cx-h4,thead tr') ? 36 : 0;
    spans.push([Math.round(r.top-offset), Math.round(r.bottom-offset)+extra]);
  }
  for (let top = 0; top < height;) {
    let end = Math.min(height, top + limit);
    if (end < height) {
      for (;;) {
        const cut = spans.reduce((y,[a,b]) => a > top && a < end && b > end ? Math.min(y,a) : y, end);
        if (cut === end) break;
        end = cut;
      }
    }
    yield { top, end };
    top = end;
  }
}

// A self-contained SVG image keeps the original HTML tables, charts and
// emblems. Rasterize one sheet at a time to bound memory on long runs.
async function artwork(section, css, width, height, margin, top, end, number) {
  const root = svg('svg', { width, height, viewBox:[0,0,width,height].join(' ') });
  const style = svg('style', {});
  style.textContent = css;
  root.append(style);
  const sprite = document.getElementById('console-symbols');
  if (sprite) root.append(sprite.cloneNode(true));
  const box = svg('foreignObject', { x:margin, y:margin, width:width-2*margin, height:end-top });
  const wrap = section.parentElement.cloneNode(false);
  wrap.style.cssText = 'position:static;width:100%;height:100%;overflow:hidden';
  const copy = section.cloneNode(true);
  copy.style.transform = 'translateY(-' + top + 'px)';
  wrap.append(copy);
  box.append(wrap);
  root.append(box);
  const image = new Image();
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(root));
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d', { alpha:false });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  ctx.fillStyle = '#566176';
  ctx.font = '24px Arial';
  ctx.textAlign = 'right';
  ctx.fillText(String(number), 2*(width-margin), 2*height-44);
  const rgba = ctx.getImageData(0,0,canvas.width,canvas.height).data;
  canvas.width = canvas.height = 0;
  const rgb = new Uint8Array(width*height*12);
  for (let i=0,j=0;i<rgba.length;i+=4) {
    rgb[j++]=rgba[i]; rgb[j++]=rgba[i+1]; rgb[j++]=rgba[i+2];
  }
  const stream = new Blob([rgb]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function experiencePdf(doc) {
  const [css] = await Promise.all([local('./experience.css').then(r => r.text()), init()]);
  const host = await paper(doc);
  let writer;
  try {
    await inlineImages(host);
    writer = new Export(W.export.paperTitle + ' ' + doc.run.short);
    let number = 0;
    for (const section of host.children) {
      const stage = section.classList.contains('xp-sheet');
      const [width,height,margin] = stage ? [1588,1123,46] : [794,1123,60];
      const bounds = section.getBoundingClientRect(), text = lines(section,bounds);
      const heading = stage ? (number ? '' : W.export.paperTitle) : section.querySelector('h1').textContent;
      for (const {top,end} of slices(section,Math.ceil(bounds.height),height-2*margin,text)) {
        const image = await artwork(section,css,width,height,margin,top,end,++number);
        const selected = text.filter(l => l.y+l.h/2 >= top && l.y+l.h/2 < end)
          .map(l => [(margin+l.x)*pt,(margin+l.y-top)*pt,l.w*pt,l.h*pt,l.text]);
        writer.page(width*pt,height*pt,width*2,height*2,image,JSON.stringify(selected),top ? '' : heading);
      }
    }
    const pdf = writer;
    writer = null; // finish consumes the Rust document.
    return pdf.finish();
  } finally {
    writer?.free();
    host.remove();
  }
}
