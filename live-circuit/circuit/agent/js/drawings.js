// The IDE stores drawing data as ordinary project edits. Project source and
// the opaque frame never receive a path, a project ID or access to the writer.
const namePattern = /^[a-zA-Z0-9][a-zA-Z0-9 _-]{0,47}$/;
const prefix = 'drawings/', suffix = '.drawing.json';
export function drawingPath(name) {
  if (typeof name !== 'string' || !namePattern.test(name) || name.trim() !== name) throw Error('invalidName');
  return prefix + name.replaceAll(' ', '.') + suffix;
}

export function drawingFiles(files) {
  const saved = new Map();
  for (const [path, text] of Object.entries(files)) {
    if (!path.startsWith(prefix) || !path.endsWith(suffix)) continue;
    const name = path.slice(prefix.length, -suffix.length).replaceAll('.', ' ');
    if (namePattern.test(name) && name.trim() === name && path === drawingPath(name)) saved.set(name, text);
  }
  return saved;
}

// v1 stores SVG objects in paint order, parents before children. This also
// rules out cycles and limits the work a restore can request from the page.
export function checkedRows(rows) {
  const invalid = () => { throw Error('invalidData'); };
  if (!Array.isArray(rows) || !rows.length || rows.length > 64) invalid();
  const groups = new Map(), shapes = new Set();
  let selections = 0;
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 7) invalid();
    const [kind, name, parent, x, y, color, selected] = row;
    const group = kind === 'Container';
    if (typeof name !== 'string' || !/^(Rectangle|Circle|Triangle|Diamond|Container) [1-9][0-9]?$/.test(name) ||
        name.split(' ')[0] !== kind || typeof parent !== 'string' || (parent && !groups.has(parent)) ||
        !Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 760 || Math.abs(y) > 412 ||
        typeof color !== 'string' || !/^(?:[a-z]{1,24}|#[a-f0-9]{6})$/i.test(color) || typeof selected !== 'boolean') invalid();
    const id = Number(name.split(' ')[1]);
    if (group) {
      const depth = 1 + (groups.get(parent) ?? 0);
      if (depth > 4 || groups.has(name)) invalid();
      groups.set(name, depth);
    } else {
      if (shapes.has(id)) invalid();
      shapes.add(id);
    }
    if (selected) selections++;
  }
  // Restored counters must issue fresh names even when paint order changed.
  if (selections !== 1 || [...shapes].some(id => id > shapes.size) ||
      [...groups.keys()].some(name => Number(name.split(' ')[1]) > groups.size)) invalid();
  return rows;
}
export function readDrawing(text) {
  if (typeof text !== 'string' || text.length > 20000) throw Error('invalidData');
  let body;
  try { body = JSON.parse(text); } catch { throw Error('invalidData'); }
  if (body?.version !== 1) throw Error('invalidData');
  return checkedRows(body.rows);
}

export async function saveDrawing({ name, rows, known, read, write, current }) {
  const file = drawingPath(name);
  const line = JSON.stringify({ version: 1, rows: checkedRows(rows) });
  const before = await read(file);
  if (!current()) throw Error('stale');
  if (before !== known) throw Error('changed');
  if (before !== undefined) readDrawing(before);
  const result = await write({ file, write: [line] });
  if (result?.status !== 'KEPT') throw Error('failed');
  const kept = await read(file);
  if (!current()) throw Error('stale');
  if (kept !== line + '\n') throw Error('unverified');
  return kept;
}

// Only a matching reply on the current frame's private port resolves a press.
// An unsolicited frame message never initiates an edit.
export function askDrawing(port, action, rows, timeout) {
  return new Promise((resolve, reject) => {
    const id = crypto.randomUUID();
    const finish = result => {
      clearTimeout(timer);
      port.removeEventListener('message', receive);
      if (result === false) reject(Error('frameFailed'));
      else resolve(result);
    };
    const receive = ({data}) => { if (data?.drawing === id) finish(data.result); };
    const timer = setTimeout(() => finish(false), timeout);
    port.addEventListener('message', receive);
    port.postMessage({ id, action, rows });
  });
}
