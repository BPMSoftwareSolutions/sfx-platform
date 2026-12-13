// A template of the experience's words, filled: each {name} its value, and a [segment] said only where every name in it
// has a value. A module of its own, so the console fills the experience switch's links from experience/data/words.json
// without loading the experience (experience-data.js re-exports it for the experience's own modules).
export function fill(template, values) {
  const has = k => values[k] !== undefined && values[k] !== null && values[k] !== '';
  return String(template).replace(/\[([^[\]]*)\]/g, (_, inner) => [...inner.matchAll(/\{([a-zA-Z]+)\}/g)].every(([, k]) => has(k)) ? inner : '')
    .replace(/\{([a-zA-Z]+)\}/g, (m, k) => has(k) ? String(values[k]) : m);
}
