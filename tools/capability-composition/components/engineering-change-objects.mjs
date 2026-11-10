// The schema objects an engineering-change source creates, alters or drops: analysis.fv_engineering_change_objects,
// ported exactly. Statement heads are found in the lowercased source; brackets are removed, an unqualified name is
// in dbo, a name must start with a letter or underscore (so quoted text, temporary tables and table variables are not
// objects), and each name is reported once, at its first head. Rows are in name order, as the function's key keeps them.
import {lowerSameLength} from './sql-json.mjs';

const HEADS = [
  ['create or alter procedure ', 'PROCEDURE'], ['create or alter function ', 'FUNCTION'], ['create or alter view ', 'VIEW'],
  ['create or alter trigger ', 'TRIGGER'], ['create procedure ', 'PROCEDURE'], ['create function ', 'FUNCTION'], ['create view ', 'VIEW'],
  ['create trigger ', 'TRIGGER'], ['create table ', 'TABLE'], ['alter procedure ', 'PROCEDURE'], ['alter function ', 'FUNCTION'],
  ['alter view ', 'VIEW'], ['alter trigger ', 'TRIGGER'], ['alter table ', 'TABLE'], ['drop procedure ', 'PROCEDURE'],
  ['drop function ', 'FUNCTION'], ['drop view ', 'VIEW'], ['drop trigger ', 'TRIGGER'], ['drop table ', 'TABLE'],
];
const SPACE = new Set([' ', '\t', '\n', '\r']);
const NAME_END = new Set([' ', '\t', '\n', '\r', '(', ';', ',']);

/** [{objectName, objectType, firstPosition}] in name order. */
export function engineeringChangeObjects(sql) {
  const l = lowerSameLength(sql);
  const len = sql.replace(/ +$/, '').length;
  const objects = new Map();
  for (const [head, objectType] of HEADS) {
    for (let p = l.indexOf(head); p >= 0; p = l.indexOf(head, p + head.length)) {
      let s = p + head.length;
      while (s < len && SPACE.has(l[s])) s += 1;
      if (l.slice(s, s + 10).replace(/ +$/, '') === 'if exists') {
        s += 10;
        while (s < len && SPACE.has(l[s])) s += 1;
      }
      let e = s;
      while (e < len && !NAME_END.has(l[e])) e += 1;
      let name = sql.slice(s, e).replaceAll('[', '').replaceAll(']', '').slice(0, 400);
      if (name.length > 0 && /^[a-z_]/i.test(name)) {
        if (!name.includes('.')) name = ('dbo.' + name).slice(0, 400);
        const key = name.replace(/ +$/, '');
        if (!objects.has(key)) objects.set(key, {objectName: name, objectType, firstPosition: p + 1});
      }
    }
  }
  return [...objects.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, o]) => o);
}
