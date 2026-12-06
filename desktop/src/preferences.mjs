// What the app keeps for a person across launches, in its own folder: only the shell's theme (sfx.theme). A page reads
// and writes it through the desktop bridge (preference); every other key, and any value that is not a short word, is
// refused.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

const KEYS = new Set(['sfx.theme']);
const valid = (key, value) => KEYS.has(key) && (value === undefined || (typeof value === 'string' && /^[a-z-]{1,64}$/.test(value)));

export function createPreferences(file) {
  const load = async () => { try { const v = JSON.parse(await readFile(file, 'utf8')); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
  return {
    async get(key) {
      if (!valid(key)) throw new Error('PREFERENCE_INVALID');
      const v = (await load())[key];
      return valid(key, v) ? v ?? null : null;
    },
    async set(key, value) {
      if (!valid(key, value) || value === undefined) throw new Error('PREFERENCE_INVALID');
      const kept = Object.fromEntries(Object.entries(await load()).filter(([k, v]) => valid(k, v)));
      kept[key] = value;
      await mkdir(path.dirname(file), { recursive: true });
      const next = file + '.next';
      await writeFile(next, JSON.stringify(kept) + '\n', { mode: 0o600 });
      await rename(next, file);
    },
  };
}
