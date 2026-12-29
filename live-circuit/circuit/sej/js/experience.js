// @ts-check
/**
 * The experience contract, the first upstream contract (docs/scenario-driven-architecture.md), read against each scene's canonical feature,
 * and every step of a scene joined to the scenario it demonstrates. The same in Node and the browser: the caller reads the contract and each
 * feature's Gherkin and hands them in, and nothing here reads a file. Every throw names what departs, so a caption never drifts from its
 * feature and a step never speaks for another scene's.
 *
 *   experienceOf(contract, texts) → { experience, sources }   texts: each feature's id → its .feature text; sources: each scene → its feature's id
 *   providersAsked(spec, text) → what the feature asks of each provider outside its own rules, once each, with every contract it hands it
 *   stepCaptions(experience, scenes, subjects) → Map<scenario, { caption, providers, say }>
 *   captionHtml(step) → the caption as the screen shows it: exactly its clauses with their line breaks, each provider marked where it drives
 *

 * A scene's steps are its feature's scenarios, in order: each beat's id and serves.scenario are a scenario of its own scene's feature, its
 * caption is captionOf(scenario), and its providers are each one the scenario tags, by the word its consumer contract gives it or, for a
 * provider of a subject feature the step demonstrates, the experience contract's providerNames. A beat's shows.source is the digest of its
 * scenario's caption and providers, so a reworded scenario fails its beat until what the beat shows is read again.
 */
import { captionOf, featureOfGherkin, gherkinOf, providerSpans, WORKED_OUT } from './feature.js';
import { canonical, sha256 } from './declaration.js';

const esc = (/** @type {any} */ s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * A step's caption as the screen shows it: its visible text is exactly the feature's clauses, line breaks included; each provider is marked
 * (data-provider) over the words that name it, and each clause's keyword is its label.
 * @param {{ caption: string, providers: { id: string, from: number, to: number }[] }} step
 */
export function captionHtml(step) {
  const { caption, providers } = step;
  let html = '', i = 0;
  for (const { id, from, to } of providers) {
    html += esc(caption.slice(i, from)) + `<strong data-provider="${esc(id)}">${esc(caption.slice(from, to))}</strong>`;
    i = to;
  }
  return (html + esc(caption.slice(i))).replace(/^(Given|When|Then|And) /gm, '<b>$1</b> ');
}

/** A feature's rule rows stand under its Gherkin as comments, so the Gherkin is what is left without them. */
const RULE = /^\s*#@/;
/**
 * What a feature asks of each provider. A step its own rules work out asks for nobody, and a provider asked at two steps is one consumer. A row
 * takes contracts by name. Where the rules write what a step sends (#@map), it takes the contract that names itself in it, else the input's.
 * @param {any} spec @param {string} text the feature's text
 */
export function providersAsked(spec, text) {
  const sent = new Map(text.split('\n').flatMap((l) => { const m = /^\s*#@map ([\w-]+)\.[\w-]+ = (.+)$/.exec(l); return m ? [[m[1], /contractId:"([^"]+)"/.exec(m[2])?.[1]]] : []; }));
  /** @type {Map<string, any>} */ const asked = new Map();
  for (const p of spec.providers) {
    if (p.id === WORKED_OUT) continue;
    const was = asked.get(p.id), takes = sent.has(p.step) ? [sent.get(p.step) ?? spec.input.contract] : p.takes ?? [];
    asked.set(p.id, was ? { ...was, takes: [...new Set([...was.takes, ...takes])], says: `${was.says} ${p.says}` } : { ...p, takes });
  }
  return [...asked.values()];
}

/**
 * The experience contract with each scene's feature read from its Gherkin, held to be the feature the contract holds for it.
 * @param {any} contract the experience contract as kept (data/experience-contract.json)
 * @param {Record<string, string>} texts each feature's .feature text, by the feature's id
 */
export function experienceOf(contract, texts) {
  /** @type {Record<string, string>} */ const sources = {};
  const features = contract.features.map((/** @type {any} */ { scene, feature }) => {
    const id = feature.id;
    if (!/^[a-z][a-z0-9.-]*$/.test(id)) throw new Error(`the experience contract names an invalid feature identity ${id}`);
    if (sources[scene]) throw new Error(`scene ${scene} has two features`);
    if (Object.values(sources).includes(id)) throw new Error(`${id} speaks for two scenes`);
    if (typeof texts[id] !== 'string') throw new Error(`no feature file for ${id}`);
    const text = texts[id].replace(/\r\n/g, '\n');
    const parsed = featureOfGherkin(text);
    const spec = /** @type {any} */ (parsed).spec, plain = text.split('\n').filter((l) => !RULE.test(l)).join('\n').trimEnd() + '\n';
    if (!spec) throw new Error(`${id}.feature:${/** @type {any} */ (parsed).line} ${/** @type {any} */ (parsed).refused}`);
    if (spec.id !== id || gherkinOf(spec) !== plain) throw new Error(`${id}.feature: expected @capability:${id} and canonical Gherkin in Given, When, Then order`);
    // The feature's grammar carries the event's responsibility; its service identity is the contract's.
    spec.event.id = feature.event.id;
    // A feature that holds its rules asks each provider at the steps those rules send to. The contract names each provider once, with what it is handed.
    const providers = plain === text ? spec.providers : providersAsked(spec, text);
    if (gherkinOf({ ...feature, providers: spec.providers }) !== plain || canonical(feature.providers) !== canonical(providers)) throw new Error(`the experience contract's ${id} is not its feature file`);
    sources[scene] = id;
    return { scene, feature: { ...spec, providers } };
  });
  return { experience: { ...contract, features }, sources };
}

/**
 * Every step of every scene joined once to the scenario it demonstrates: its caption, its providers with their spans in it, and the clauses
 * spoken as one sentence.
 * @param {any} xp the experience, as experienceOf gives it @param {any[]} scenes @param {any[]} subjects the obligations a step may demonstrate
 */
export function stepCaptions(xp, scenes, subjects) {
  const scenarios = new Map(), featureOf = new Map();
  for (const { scene, feature } of xp.features) for (const sc of feature.scenarios) {
    if (scenarios.has(sc.id)) throw new Error(`duplicate @scenario:${sc.id}`);
    for (const key of ['given', 'when', 'then']) {
      if (!sc[key]?.length || sc[key].some((/** @type {string} */ s) => !s.trim())) throw new Error(`${sc.id} has no ${key}`);
    }
    scenarios.set(sc.id, sc); featureOf.set(sc.id, { scene, id: feature.id });
  }
  for (const { scene, feature } of xp.features) if (!scenes.some((s) => s.id === scene)) throw new Error(`${feature.id} speaks for ${scene}, which is no scene`);
  const captions = new Map();
  for (const scene of scenes) for (const ch of scene.chapters) for (const b of ch.beats) {
    const where = `${scene.id}#${ch.id}/${b.id}`, sc = scenarios.get(b.serves?.scenario);
    const own = xp.features.find((/** @type {any} */ f) => f.scene === scene.id)?.feature.id;
    if (!own) throw new Error(`${scene.id} has no feature file of its own`);
    if (sc && featureOf.get(sc.id).scene !== scene.id) throw new Error(`${where} demonstrates @scenario:${sc.id} of ${featureOf.get(sc.id).id}, not of its own feature ${own}`);
    if (!sc || sc.id !== b.id || captions.has(sc.id)) throw new Error(`${where} must demonstrate its own unique @scenario:${b.id}`);
    if ('say' in b || 'caption' in b) throw new Error(`${where} overrides the feature caption`);
    const caption = captionOf(sc);
    if (b.shows) {
      const source = sha256(JSON.stringify([caption, sc.providers])).slice('sha256:'.length);
      if (source !== b.shows.source) throw new Error(`${where}: the feature or its providers changed since what it shows was read (${source})`);
    }
    const calls = new Set();
    for (const id of b.serves.subjects) {
      const subject = subjects.find((o) => o.id === id);
      if (!subject) throw new Error(`${where} names unknown subject ${id}`);
      for (const p of subject.spec.providers) calls.add(p.id);
    }
    if (!sc.providers?.length || new Set(sc.providers).size !== sc.providers.length) throw new Error(`${where} needs distinct @providers`);
    const providers = sc.providers.map((/** @type {string} */ id) => {
      const consumer = xp.consumers.find((/** @type {any} */ c) => c.id === id && c.serves.includes(sc.id));
      const name = consumer?.word ?? (calls.has(id) ? xp.providerNames?.[id] : undefined);
      if (!name) throw new Error(`${where}: ${id} must serve this scenario or be declared by its subject`);
      return { id, name };
    });
    // The clauses spoken as one sentence; the Gherkin keywords are the screen's labels.
    const given = sc.given.join(' and ');
    const say = `${given[0].toUpperCase()}${given.slice(1)}. When ${sc.when.join(' and ')}, ${sc.then.join(' and ')}.`;
    captions.set(sc.id, { caption, providers: providerSpans(caption, providers), say });
  }
  for (const id of scenarios.keys()) if (!captions.has(id)) throw new Error(`no step demonstrates @scenario:${id}`);
  return captions;
}
