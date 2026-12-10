// Test evidence only. Run with Node, the pinned sfx-website checkout and an optional Chromium executable.
// Rebuild only inspection references and outputs. Keep every original action, event identity and expected fact.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync, gunzipSync } from 'node:zlib';
import { chromium } from '../../../desktop/node_modules/playwright/index.mjs';

const file = new URL('scenes.json.gz', import.meta.url);
const E = JSON.parse(gunzipSync(readFileSync(file)));
const design = pathToFileURL(resolve(process.argv[2], 'designs/coding-agent') + '/');
const load = name => import(new URL(name, design).href);
const { bundle } = await load('scripts/bundle.mjs');
const { replay } = await load('js/scene.js');
const { nodeOf, sourceAt } = await load('js/inspect.js');
const { entriesOf, conversationOf } = await load('js/stream.js');
const D = bundle();
const browser = await chromium.launch({ executablePath: process.argv[3] });
try {
  const page = await browser.newPage();
  const outputs = {}, refs = new Map();
  const identity = l => JSON.stringify([l.run, l.object.kind, l.object.id, l.object.revision, l.object.digest]);
  // The reference design exposes its computed observations through nodeOf. Recover values and
  // relationships from its inert markup. Never put markup, design URLs or commands into the output.
  const tree = n => ({ body: n.body, relations: n.more.map(r => ({ id: r.id, label: r.word, evidence: tree(r.node()) })) });
  for (const id of ['question', 'pickup', 'correction', 'blocked', 'dividend', 'resilience']) {
    const scene = E.scenes[id], end = replay(D, D.scenes[id]);
    const turns = Object.values(scene.final).flatMap(c => c.turns);
    for (const th of end.threads) for (const t of th.turns) {
      const turn = turns.find(v => v.turnId === 't-' + t.id.replaceAll('.', '-'));
      assert(turn, id + ' ' + t.id);
      for (const x of entriesOf(t, D)) {
        const line = turn.lines.find(l => l.lineId === x.key);
        if (!line?.object && !line?.members) continue;
        const ctx = { D, subject: conversationOf(t, D)?.subject, turn: t, key: t.id + '/' + x.key, beat: x.beat ?? null };
        for (const [i, l] of (line.members ?? [line]).entries()) {
          if (!l.object) continue;
          const o = line.members ? { kind: x.members.kind, from: x.members.from + '/' + i } : x.object;
          const key = turn.turnId + ':' + x.key + (line.members ? ':' + i : '');
          const node = tree(nodeOf(o, ctx));
          const claim = o.kind === 'claim' ? sourceAt(D, o.from).id : null;
          const capability = D.sources.dividend.doc.id;
          const evidence = await page.evaluate(({ node, claim, capability }) => {
            const text = el => el.textContent.trim();
            const facts = el => Array.from(el.childNodes).flatMap(child => {
              if (child.nodeType === 3) return text(child) ? [{ text: text(child) }] : [];
              if (child.nodeType !== 1 || child.matches('svg,script,style')) return [];
              if (child.matches('pre')) {
                const lines = Array.from(child.querySelectorAll('.ca-cl'));
                return [{ language: child.dataset.language, code: lines.length ? lines.map(l => l.textContent).join('\n') : child.textContent }];
              }
              if (child.matches('.ca-ba') && child.children.length === 2) return [{ before: facts(child.children[0]), after: facts(child.children[1]) }];
              if (child.matches('blockquote')) {
                const cite = child.querySelector('cite'), source = cite ? text(cite) : '';
                cite?.remove();
                return [{ quote: text(child), source }];
              }
              if (child.matches('.ca-message') && child.querySelector('.ca-value')) return [{ preview: Array.from(child.querySelectorAll('.ca-value'), v => ({
                relation: v.dataset.t.split('/').at(-1), value: text(v), label: v.title
              })) }];
              if (child.matches('.ca-out')) {
                const dest = JSON.parse(child.dataset.cmd).away.dest;
                if (dest === 'run-analysis' && claim) return [{ claim }];
                if (dest === 'circuit-maintenance') return [{ capability }];
                throw Error('Unmapped destination ' + dest);
              }
              if (child.matches('table')) return [{ rows: Array.from(child.rows, r => Array.from(r.cells, text)) }];
              if (child.matches('dl') && !child.querySelector('pre')) return [{ rows: Array.from(child.querySelectorAll('dt'), d => [text(d), text(d.nextElementSibling)]) }];
              if (child.matches('p,li,dt,dd,b,h3,h4') && !child.querySelector('pre,button,table,ul,dl')) return text(child) ? [{ text: text(child) }] : [];
              return facts(child);
            });
            const convert = n => ({
              facts: facts(new DOMParser().parseFromString(n.body, 'text/html').body),
              relations: n.relations.map(r => ({ ...r, evidence: convert(r.evidence) }))
            });
            return convert(node);
          }, { node, claim, capability });
          const { kind, id: name, revision, digest } = l.object;
          const output = outputs[l.run] ??= { contractId: 'agent-inspection.v1', entries: [] };
          const entry = { key, kind, id: name, revision, digest, evidence };
          const previous = output.entries.find(e => e.key === key);
          if (previous) assert.deepEqual(entry, previous);
          else output.entries.push(entry);
          refs.set(identity(l), key);
        }
      }
    }
  }
  function attach(v) {
    if (!v || typeof v !== 'object') return;
    if (v.run && v.object && refs.has(identity(v))) v.object.inspection = refs.get(identity(v));
    Object.values(v).forEach(attach);
  }
  attach(E.scenes);
  E.inspections = outputs;
  writeFileSync(file, gzipSync(JSON.stringify(E), { level: 9 }));
  console.log(Object.keys(outputs).length, 'inspection outputs');
} finally { await browser.close(); }
