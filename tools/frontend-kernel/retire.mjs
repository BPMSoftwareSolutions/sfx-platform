// Preserve the exact original for parity. This transition accepts a checked
// inventory row, never a path from the command line or a requested destination.
import fs from 'node:fs';
import path from 'node:path';
import { sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';

const parse = bytes => JSON.parse(bytes.toString('utf8'));
const encode = doc => Buffer.from(JSON.stringify(doc, null, 2) + '\n');
const digest = bytes => sha256(bytes.toString('utf8').replace(/\r\n/g, '\n'));

export function retire(root, row, verify) {
  if (row.stage !== 'retire' || row.retired || !row.proven || !row.approved || !row.covered ||
      !row.match || !row.fresh || row.uncovered.length || row.holes || typeof verify !== 'function')
    throw Error('Retirement is not qualified');
  const id = row.module;
  if (!/^[a-z][a-z0-9-]*$/.test(id)) throw Error('Invalid module');
  const base = fs.realpathSync(root);
  function inside(file) {
    const name = path.resolve(base, file);
    if (!name.startsWith(base + path.sep) || fs.realpathSync(name) !== name || !fs.statSync(name).isFile())
      throw Error('Unexpected file: ' + file);
    return name;
  }
  const mod = inside('kernel/modules/' + id + '.json'), pins = inside('kernel/manifest.json');
  const parity = inside('kernel/parity/' + id + '.json');
  const before = new Map([mod, pins, parity].map(f => [f, fs.readFileSync(f)]));
  const data = parse(before.get(mod)), manifest = parse(before.get(pins));
  const file = data.copy;
  if (data.id !== id || data.file !== row.file || file.startsWith('retirement/') ||
      !/^(?:[a-z0-9][a-z0-9.-]*\/)*[a-z0-9][a-z0-9.-]*\.js$/.test(file)) throw Error('Wrong file');
  const original = inside(file);
  const content = fs.readFileSync(original);
  if (digest(content) !== row.digest) throw Error('Original changed before retirement');
  data.copy = 'retirement/' + file;
  const selected = manifest.sources.filter(p => p.module === id);
  if (!selected.length || selected.length !== row.sources || selected.some(p =>
    p.retired || p.file !== file || p.original !== row.digest || p.parity !== row.writing)) throw Error('Pins changed before retirement');
  for (const pin of selected) pin.retired = data.copy;
  const edits = new Map([[mod, encode(data)], [pins, encode(manifest)]]);
  let dir = base;
  for (const part of data.copy.split('/').slice(0, -1)) {
    dir = path.join(dir, part);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir);
    if (fs.realpathSync(dir) !== dir || !fs.statSync(dir).isDirectory()) throw Error('Unexpected retirement directory');
  }
  const target = path.join(base, data.copy);
  // An exclusive copy cannot overwrite an earlier retirement. The live copy
  // leaves only after a byte-for-byte readback, with rollback on failed proof.
  fs.copyFileSync(original, target, fs.constants.COPYFILE_EXCL);
  let moved = false;
  try {
    if (!fs.readFileSync(target).equals(content) || !fs.readFileSync(original).equals(content)) throw Error('Copy changed');
    for (const [name, body] of edits) {
      if (!fs.readFileSync(name).equals(before.get(name))) throw Error('Concurrent edit to ' + name);
      fs.writeFileSync(name, body);
    }
    fs.unlinkSync(original);
    moved = true;
    verify(id);
  } catch (error) {
    if (moved && !fs.existsSync(original)) fs.writeFileSync(original, content, { flag: 'wx' });
    for (const [name, body] of edits) if (fs.readFileSync(name).equals(body)) fs.writeFileSync(name, before.get(name));
    if (fs.existsSync(parity) && parse(fs.readFileSync(parity)).copy.path === data.copy) fs.writeFileSync(parity, before.get(parity));
    if (fs.readFileSync(original).equals(content) && fs.readFileSync(target).equals(content)) fs.unlinkSync(target);
    throw error;
  }
}
