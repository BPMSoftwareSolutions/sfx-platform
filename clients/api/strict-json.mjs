// JSON.parse preserves only the last occurrence of a key. Inspect the grammar
// first so neither escaped duplicate keys nor nested duplicates lose evidence.
export function strictJson(text) {
  let at = 0;
  const space = () => { while (/[\x20\t\r\n]/.test(text[at] || '\0')) at++; };
  const string = () => {
    const start = at++;
    while (at < text.length) {
      const c = text[at++];
      if (c === '"') return JSON.parse(text.slice(start, at));
      if (c === '\\') at++;
    }
    throw new Error('JSON_INVALID');
  };
  const value = depth => {
    if (depth > 128) throw new Error('JSON_DEPTH_EXCEEDED');
    space();
    if (text[at] === '{') {
      at++; space(); const keys = new Set();
      if (text[at] === '}') { at++; return; }
      while (true) {
        space(); if (text[at] !== '"') throw new Error('JSON_INVALID');
        const key = string(); if (keys.has(key)) throw new Error('JSON_DUPLICATE_KEY'); keys.add(key);
        space(); if (text[at++] !== ':') throw new Error('JSON_INVALID');
        value(depth + 1); space(); const end = text[at++];
        if (end === '}') return;
        if (end !== ',') throw new Error('JSON_INVALID');
      }
    }
    if (text[at] === '[') {
      at++; space(); if (text[at] === ']') { at++; return; }
      while (true) {
        value(depth + 1); space(); const end = text[at++];
        if (end === ']') return;
        if (end !== ',') throw new Error('JSON_INVALID');
      }
    }
    if (text[at] === '"') { string(); return; }
    const match = /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(text.slice(at));
    if (!match) throw new Error('JSON_INVALID'); at += match[0].length;
  };
  value(0); space(); if (at !== text.length) throw new Error('JSON_INVALID');
  return JSON.parse(text);
}
