// Build the parser DEPENDENCY and provider entry from the locally authored, trusted reader
// modules and the digest-pinned Acorn UMD artifact. This tool never evaluates those bytes.
import { dependency as parser } from '../mapping.mjs';
import { createHash } from 'node:crypto';
import { repairController, guardCycles } from './repair.mjs';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = path.join(ROOT, 'artifacts/frontend-kernel');
const [archive] = parser.semantics.artifacts;
const types = JSON.parse(await readFile(path.join(ROOT, 'docs/frontend-kernel/design/acorn-typescript.json'), 'utf8'));
const { url: ACORN_URL, member: { path: ACORN_MEMBER, bytes: ACORN_BYTES, digest: ACORN_DIGEST } } = archive;

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const sha512 = (bytes) => createHash('sha512').update(bytes).digest('base64');
const literal = (value) => ({ op: 'literal', value });
const scope = (path) => ({ op: 'path', from: 'scope', path });

function tarMember(tar, memberName) {
  // Read only the archive member and its bytes. No package code is loaded or executed.
  let offset = 0;
  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every(byte => byte === 0)) break;
    const name = header.subarray(0, 100).toString('utf8').replace(/\0.*$/s, '');
    const prefix = header.subarray(345, 500).toString('utf8').replace(/\0.*$/s, '');
    const fullName = prefix ? `${prefix}/${name}` : name;
    const size = Number.parseInt(header.subarray(124, 136).toString('ascii').replace(/\0.*$/s, '').trim() || '0', 8);
    const start = offset + 512;
    if (fullName === memberName) return tar.subarray(start, start + size);
    offset = start + Math.ceil(size / 512) * 512;
  }
  throw new Error(`Pinned package member missing: ${memberName}`);
}

function noDynamicSyntax(label, source) {
  if (/\b(?:eval|Function)\s*\(/.test(source) || /\bimport\s*\(/.test(source))
    throw new Error(`${label} contains a dynamic execution or import form`);
  if (/^\s*(?:import|export)\b/m.test(source))
    throw new Error(`${label} must be a classic script for the admitted vm.Script profile`);
}

async function verifiedMember(pin, fetchImpl) {
  const acornResponse = await fetchImpl(pin.url, { redirect: 'error' });
  if (!acornResponse.ok) throw new Error(`Acorn artifact fetch failed: ${acornResponse.status}`);
  const compressed = Buffer.from(await acornResponse.arrayBuffer());
  assert.equal(compressed.length, pin.bytes);
  assert.equal('sha256:' + sha256(compressed), pin.digest);
  assert.equal('sha512-' + sha512(compressed), pin.integrity);
  const tar = gunzipSync(compressed, { maxOutputLength: 2_000_000 });
  const member = tarMember(tar, pin.member.path);
  assert.equal(member.byteLength, pin.member.bytes, 'Pinned parser byte length differs');
  assert.equal('sha256:' + sha256(member), pin.member.digest, 'Pinned parser digest differs');
  return {compressed, member};
}

export async function buildParserDeclaration({ fetchImpl = fetch, moduleBindings = 0, links = false } = {}) {
  const { compressed, member: acorn } = await verifiedMember(archive, fetchImpl);
  const typed = moduleBindings >= 40 ? await verifiedMember(types, fetchImpl) : null;

  const files = { detect: 'reading/detect.js', lower: 'writing/lower.js', answer: 'parser/answer.js' };
  const modules = {};
  for (const [name, file] of Object.entries(files)) {
    const text = (await readFile(path.join(ROOT, 'docs/frontend-kernel', file), 'utf8')).replaceAll('\r\n', '\n');
    noDynamicSyntax(file, text);
    modules[name] = text;
  }
  if (moduleBindings) {
    // Compile the proposed boundary in the existing writer's lexical scope.
    // Keep the qualified reader byte-identical until its own revision is selected.
    const file = 'writing/modules.js';
    const boundary = (await readFile(path.join(ROOT, 'docs/frontend-kernel', file), 'utf8')).replaceAll('\r\n', '\n');
    noDynamicSyntax(file, boundary);
    const dispatch = '  const original = machine ? machineBoundary(boundary.machine) : viewBoundary(boundary.view);';
    assert.equal(modules.lower.split(dispatch).length, 2, 'The writer boundary changed');
    const expressions = (await readFile(path.join(ROOT, 'docs/frontend-kernel/writing/expressions.js'), 'utf8')).replaceAll('\r\n', '\n');
    noDynamicSyntax('writing/expressions.js', expressions);
    const slot = '  // Module operations';
    assert.equal(boundary.split(slot).length, 2, 'The export boundary changed');
    let writer = boundary.replace(slot, () => expressions);
    if (moduleBindings >= 9) {
      const named = (await readFile(path.join(ROOT, 'docs/frontend-kernel/writing/named.js'), 'utf8')).replaceAll('\r\n', '\n');
      noDynamicSyntax('writing/named.js', named);
      const end = '    for (const form of trace[id])';
      assert.equal(writer.split(end).length, 2, 'The source completion changed');
      writer = writer.replace(end, () => named + end);
    }
    if (moduleBindings >= 10) {
      const file = 'writing/patterns.js';
      const patterns = (await readFile(path.join(ROOT, 'docs/frontend-kernel', file), 'utf8')).replaceAll('\r\n', '\n');
      noDynamicSyntax(file, patterns);
      const start = '  const out = Object.create(null)';
      const inspect = '          if (x.type === \'NewExpression\') {';
      assert.equal(writer.split(start).length, 2, 'The module context changed');
      assert.equal(writer.split(inspect).length, 2, 'The expression inspection changed');
      writer = writer.replace(start, () => patterns + start).replace(inspect, () =>
        '          if (inspectPattern(x, inspectExpression)) return false;\n' +
        '          if (x.type === "CallExpression" && localClosures.has(x.callee.name) && !definitions.has(x.callee.name)) return;\n' + inspect);
    }
    if (moduleBindings >= 11) {
      const file = 'writing/equivalents.js';
      const equivalents = (await readFile(path.join(ROOT, 'docs/frontend-kernel', file), 'utf8')).replaceAll('\r\n', '\n');
      noDynamicSyntax(file, equivalents);
      const reference = (await readFile(path.join(ROOT, 'live-circuit/circuit/sej/js/declaration.js'), 'utf8')).replaceAll('\r\n', '\n');
      const inspect = '      inspectFunction(node);\n      if (holes.length === count) {';
      assert.equal(writer.split(inspect).length, 2, 'The function inspection changed');
      writer = 'const operatorSource = ' + JSON.stringify(reference) + ';\n' + writer.replace(inspect, () =>
        equivalents + `      const op = equivalent(node);
      if (op && holes.length === count) {
        // The comparison accounted for every initializer as well as the export.
        for (const effect of effects) mark(s, effect, rule, 'constant:' + op);
        effects.length = 0;
        value = { op, value: path(data[0]) };
        credit(s, node, rule, value);
      } else inspectFunction(node);
      if (!op && holes.length === count) {`);
    }
    if (moduleBindings >= 12) {
      const file = 'writing/records.js';
      const records = (await readFile(path.join(ROOT, 'docs/frontend-kernel', file), 'utf8')).replaceAll('\r\n', '\n');
      noDynamicSyntax(file, records);
      const start = '  const out = Object.create(null)';
      const inspect = '          if (inspectPattern(x, inspectExpression)) return false;';
      assert.equal(writer.split(start).length, 2);
      assert.equal(writer.split(inspect).length, 2);
      writer = writer.replace(start, () => records + '\n' + start)
        .replace('!fn(d.init) && !constant(d.init)', '!fn(d.init) && !constant(d.init) && !privateSets.has(d.init)')
        .replace(inspect, () => '          if (inspectRecord(x, inspectExpression)) return false;\n' + inspect);
    }
    if (moduleBindings >= 13) {
      const file = 'writing/iteration.js';
      const iteration = (await readFile(path.join(ROOT, 'docs/frontend-kernel', file), 'utf8')).replaceAll('\r\n', '\n');
      noDynamicSyntax(file, iteration);
      const start = '  const out = Object.create(null)';
      const inspect = '          if (inspectRecord(x, inspectExpression)) return false;';
      assert.equal(writer.split(start).length, 2);
      assert.equal(writer.split(inspect).length, 2);
      writer = writer.replace(start, () => iteration + '\n' + start)
        .replace(inspect, () => '          if (inspectIteration(x, inspectExpression)) return false;\n' + inspect);
    }
    if (moduleBindings >= 14) {
      const file = 'writing/transforms.js';
      const transforms = (await readFile(path.join(ROOT, 'docs/frontend-kernel', file), 'utf8')).replaceAll('\r\n', '\n');
      noDynamicSyntax(file, transforms);
      const start = '  const out = Object.create(null)';
      const inspect = '          if (inspectIteration(x, inspectExpression)) return false;';
      assert.equal(writer.split(start).length, 2);
      assert.equal(writer.split(inspect).length, 2);
      writer = writer.replace(start, () => transforms + '\n' + start)
        .replace(inspect, () => '          if (inspectTransform(x, inspectExpression)) return false;\n' + inspect)
        .replace('!privateSets.has(d.init)', '!privateSets.has(d.init) && !privatePatterns.has(d.init)')
        .replace('(binding.named ?? []).map', '[...(binding.named ?? []), ...localDefinitions.values()].map')
        .replace("part.type === 'AssignmentExpression' ? part.right : null;",
          "part.type === 'AssignmentExpression' && part.left.type === 'Identifier' ? part.right : null;");
    }
    if (moduleBindings >= 15) {
      const file = 'writing/branches.js';
      const branches = (await readFile(path.join(ROOT, 'docs/frontend-kernel', file), 'utf8')).replaceAll('\r\n', '\n');
      noDynamicSyntax(file, branches);
      const start = '  const out = Object.create(null)';
      const inspect = '          if (inspectTransform(x, inspectExpression)) return false;';
      assert.equal(writer.split(start).length, 2);
      assert.equal(writer.split(inspect).length, 2);
      writer = writer.replace(start, () => branches + '\n' + start)
        .replace(inspect, () => '          if (inspectBranch(x, inspectExpression)) return false;\n' + inspect)
        .replace("!f.body.body.some(x => x.type === 'ReturnStatement' && x.argument)",
          "!f.body.body.some(x => x.type === 'ReturnStatement' && x.argument || returnsParse(x))");
    }
    if (moduleBindings >= 16) {
      // The local, revisioned writer package supplies the extensions. No
      // file name or executable content is accepted from a reader request.
      const folder = path.join(ROOT, 'docs/frontend-kernel/writing');
      const { updates } = JSON.parse(await readFile(path.join(folder, 'modules.json'), 'utf8'));
      const start = '  const out = Object.create(null)';
      const inspect = '          if (inspectBranch(x, inspectExpression)) return false;';
      assert.equal(writer.split(start).length, 2);
      assert.equal(writer.split(inspect).length, 2);
      for (const { revision, extension } of updates) {
        if (!extension || revision.n > moduleBindings) continue;
        assert.match(extension, /^[a-z][a-z0-9]*$/);
        const file = extension + '.js';
        const body = (await readFile(path.join(folder, file), 'utf8')).replaceAll('\r\n', '\n');
        noDynamicSyntax('writing/' + file, body);
        writer = writer.replace(start, () => body + '\n' + start)
          .replace(inspect, () => '          if (' + extension + 'Inspect(x, inspectExpression)) return false;\n' + inspect);
      }
      // A file that is one class has that class's boundary, in place of a library's exports.
      if (moduleBindings >= 24) {
        const opened = "  const out = Object.create(null), construct = [], used = new Set();\n";
        assert.equal(writer.split(opened).length, 2, 'The module boundary changed');
        writer = writer.replace(opened, () => opened + '  if (onlyClass || viewEntry) return component();\n');
      }
      // A control's listener that reads its element when it fires is a port of its own, and an attribute set only where a
      // condition holds is drawn only there (revision 28). The writer asks controls.js for both; an earlier revision never does.
      if (moduleBindings >= 28) {
        const swaps = [
          ['  function render(s, node, id) {\n', '  let heardRead = null, drawnWhere = null;\n  function render(s, node, id) {\n'],
          ["      if (kind === 'text') attrs.push(object({ [attr]: expr }));\n",
            "      if (kind === 'text') attrs.push(n >= 28 && drawnWhere ? drawnWhere(attr, expr) : object({ [attr]: expr }));\n"],
          ["    const probe = { id, entry: '$event', reads: new Set() };\n", "    const probe = { id, entry: '$event', reads: new Set(), event };\n"],
          ["      invoke(sub, listener, [{ kind: 'event' }]);\n    }, true);\n",
            "      const count = holes.length;\n      invoke(sub, listener, [{ kind: 'event' }]);\n      probe.whole = holes.length === count;\n    }, true);\n"],
          ['    let binding;\n    if (!carry.length',
            '    let binding = n >= 28 && heardRead ? heardRead(s, node, id, event, trial, carry, reads, probe.whole) : null;\n    if (!binding && !carry.length'],
          ['      binding = { port: raise.port, with: wrap(trial, raise.with) };\n    } else {\n',
            '      binding = { port: raise.port, with: wrap(trial, raise.with) };\n    } else if (!binding) {\n'],
        ];
        for (const [from, to] of swaps) {
          assert.equal(modules.lower.split(from).length, 2, 'The writer changed: ' + from);
          modules.lower = modules.lower.replace(from, () => to);
        }
      }
    }
    if (moduleBindings >= 29 && links) {
      // Only an explicit root reading may expose inspection sources. Keep them
      // separate from every exported port and from the module initializer.
      const end = '  for (const x of effects) hole(begin(\'initialize\'), x);';
      assert.equal(writer.split(end).length, 2);
      writer = 'const inspected = {};\n' + writer.replace(end, () => end + '\n  inspectLocals();');
      if (moduleBindings >= 34) {
        const named = (await readFile(path.join(ROOT, 'docs/frontend-kernel/writing/named.js'), 'utf8')).replaceAll('\r\n', '\n');
        const finish = "        for (const form of trace[key]) if (form.by === 'read') form.by = 'plain';";
        assert.equal(writer.split(finish).length, 2);
        writer = writer.replace(finish, () => "        { const id = key, node = f, rule = local;\n" +
          named.replace('(binding.named ?? []).map', '[...(binding.named ?? []), ...localDefinitions.values()].map') + '        }\n' + finish);
      }
    }
    if (moduleBindings >= 30 && links) {
      let controller = (await readFile(path.join(ROOT, 'docs/frontend-kernel/writing/controller.js'), 'utf8')).replaceAll('\r\n', '\n');
      if (moduleBindings >= 33) {
        // A startup module is addressed through its initializer. Keep the
        // earlier programs byte-identical for replay and rollback.
        const counted = (await readFile(path.join(ROOT, 'docs/frontend-kernel/writing/counted.js'), 'utf8')).replaceAll('\r\n', '\n');
        const amend = (from, to) => {
          assert.equal(controller.split(from).length, 2, from);
          controller = controller.replace(from, () => to);
        };
        amend('if (!exported.length) return;', 'if (!exported.length && (n < 33 || !owner.body.body.length)) return;');
        amend("original: module ? { kind: 'library'", "original: module && !Object.keys(out).length ? { kind: 'script', call: main, out, async: owner.async }\n      : module ? { kind: 'library'");
        amend('    function execute(x) {', counted + '\n    function execute(x) {');
        amend("case 'ForStatement': {", "case 'ForStatement': {\n          if (module && n >= 33 && x.init) return counted(x);");
        if (moduleBindings >= 34) {
          const cases = (await readFile(path.join(ROOT, 'docs/frontend-kernel/writing/switch.js'), 'utf8')).replaceAll('\r\n', '\n');
          amend('    function execute(x) {', cases + '\n    function execute(x) {');
          amend("case 'IfStatement': {", "case 'SwitchStatement': return chooseCase(x);\n        case 'IfStatement': {");
          amend('const init = x.init;', "const init = x.init ?? { type: 'VariableDeclaration', kind: 'let', declarations: [] };");
          amend('if (module && n >= 33 && x.init)', 'if (module && (n >= 33 && x.init || n >= 34 && x.update))');
          // A recursive initializer refers to its own binding before value assignment.
          amend('declaredAt.push([k, y.start]);', 'declaredAt.push([k, n >= 34 && y.init && fn(y.init) ? y.end : y.start]);');
          amend('const init = x.init ??', 'const fresh = new Set();\n  const init = x.init ??');
          amend('if (leaf.type === \'Identifier\' && counters.has(leaf.name)) missing(x);',
            "if (leaf.type === 'Identifier' && counters.has(leaf.name)) { if (n < 34 || part !== x.body) missing(x); fresh.add(leaf.name); }");
          amend('  for (const name of counters) if (frame.has(name)', `  if (fresh.size) visit(x.body, node => {
    const target = node.type === 'AssignmentExpression' ? node.left : node.type === 'UpdateExpression' ? node.argument : null;
    if (target) visit(target, value => { if (value.type === 'Identifier' && fresh.has(value.name)) missing(x); });
  });
  for (const name of counters) if (frame.has(name)`);
          amend("type: 'WhileStatement', test, body: x.body", "type: 'WhileStatement', test, body: x.body, fresh: [...fresh]");
          amend("\n            const handler = local(loopBody(x.body, [], shape.waits), 'repeat-line-'", "\n            const handler = local({ ...loopBody(x.body, [], shape.waits), fresh: x.fresh }, 'repeat-line-'");
          amend('    if (module) for (const key of f.params.flatMap', `    for (const key of f.fresh ?? []) {
      if (!cells.has(key) || !frame.has(key)) missing(f);
      frame.set(key, readField(f, frame.get(key), 'value'));
      cells.delete(key);
    }
    if (module) for (const key of f.params.flatMap`);
          amend("      const simple = c.type === 'Identifier'", `      if (n >= 34 && module && !newObject && !x.optional && !frame.has('Object') && !shared.has('Object') &&
          !top.has('Object') && !imports.has('Object') && dotted(c) === 'Object.prototype.hasOwnProperty.call')
        return send(x, 'static', { name: 'Object.hasOwn', args: argsOf(x.arguments) });
      const simple = c.type === 'Identifier'`);
          if (moduleBindings >= 35) {
            const fragment = async file => (await readFile(path.join(ROOT, 'docs/frontend-kernel/writing', file), 'utf8')).replaceAll('\r\n', '\n');
            amend('    function execute(x) {', await fragment('iterations.js') + '\n    function execute(x) {');
            amend("case 'WhileStatement': {", "case 'DoWhileStatement': return postTest(x);\n        case 'WhileStatement': {");
            amend("if (y.type === 'WhileStatement') { walk(y.test", "if (y.type === 'WhileStatement' || n >= 35 && y.type === 'DoWhileStatement') { walk(y.test");
            amend("init.kind !== 'let' ||", "!(init.kind === 'let' || n >= 35 && init.kind === 'const' && !x.update) ||");
            amend('  for (const name of counters) if (frame.has(name)',
              '  const restore = n >= 35 && lexicalLoop(x, counters);\n  if (!restore) for (const name of counters) if (frame.has(name)');
            amend('cells.delete(name); }\n}', 'cells.delete(name); }\n  if (restore) restore();\n}');
            amend('const body = [...arm.consequent];', 'const body = [...arm.consequent];\n    scopedArm(body);');
            amend("'WhileStatement', 'SwitchStatement'].includes(node.type)", "'WhileStatement', 'DoWhileStatement', 'SwitchStatement'].includes(node.type)");
            amend('y.init && fn(y.init) ? y.end', "y.init && (fn(y.init) || n >= 35 && y.init.type === 'ObjectExpression') ? y.end");
            amend('  const bindings = [];', '  const bindings = [];\n' + await fragment('namespace.js'));
            amend('if (!d.id.name && module) { bindPattern', "if (!frame.has(d.init?.name) && namespacePattern(d, send, bindPattern)) continue;\n            if (!d.id.name && module) { bindPattern");
            amend("if (module && s.type !== 'ImportSpecifier') return;",
              "if (module && n >= 35 && s.type === 'ImportNamespaceSpecifier' && bindNamespace(s, target, found)) continue;\n        if (module && s.type !== 'ImportSpecifier') return;");
            amend('if (imports.has(simple) && !frame.has(simple))', 'if (imports.has(simple) && !frame.has(simple) && !frame.has(c.object?.name))');
            amend('const receiver = valueOf(x.object, chain);',
              "if (module && !x.computed && x.object.type === 'Identifier' && !frame.has(x.object.name) && imports.has(dotted(x))) return send(x, 'imported', { name: dotted(x) });\n          const receiver = valueOf(x.object, chain);");
            amend("if (prop.computed) missing(prop);\n            const key = validKey(prop, keyOf(prop.key));",
              "if (prop.computed && (!module || n < 35)) missing(prop);\n            const key = prop.computed ? saved(prop, 'key', valueOf(prop.key)) : validKey(prop, keyOf(prop.key));");
            amend('const name = validKey(x, x.name);', "const name = module && n >= 35 && x.name === 'callee' && f !== owner ? x.name : validKey(x, x.name);");
            amend('const validKey = (x, name) => {', `const dataKey = (x, name) => module && n >= 35 && name === 'arguments' ? name : validKey(x, name);
  const fieldKey = (x, name) => module && n >= 35 && name === 'callee' ? name : dataKey(x, name);
  const validKey = (x, name) => {`);
            amend('valueOf(x.property) : validKey(x, x.property.name));', 'valueOf(x.property) : fieldKey(x, x.property.name));');
            amend("case 'Identifier': return assignName(p, value, declare);", `case 'Identifier': return assignName(p, value, declare);
        case 'MemberExpression': {
          if (!module || n < 35 || declare || p.computed || p.object.type !== 'Identifier') missing(p);
          const key = validKey(p, p.property.name);
          if (spec.unsafe.includes(key)) missing(p);
          return setField(p, valueOf(p.object), key, value);
        }`);
            amend('if (x.bigint) missing(x);', `if (x.bigint && module && n >= 35) return send(x, 'static', { name: 'BigInt', args: array([object({ item: x.bigint })]) });
          if (x.bigint) missing(x);`);
            amend("if (item.source) return;", "if (item.source && n < 35) return;");
            amend("if (item.type === 'ImportDeclaration' && item.specifiers.length) {",
              `if (module && n >= 35 && item.type === 'ExportNamedDeclaration' && item.source) {
      const target = request.tree(request.path, item.source.value);
      if (!target?.syntax) return;
      for (const s of item.specifiers) {
        const name = s.local.name, local = 're-export:' + s.exported.name;
        if (!name || !s.exported.name || !target.syntax.body.some(e => e.type === 'ExportNamedDeclaration' &&
            (e.declaration?.id?.name === name || e.declaration?.declarations?.some(d => names(d.id).includes(name)) ||
              e.specifiers?.some(p => p.exported.name === name)))) return;
        const link = { path: target.path, digest: target.digest, name, local };
        imports.set(local, link);
        bindings.push(link);
      }
    } else if (item.type === 'ImportDeclaration' && item.specifiers.length) {`);
            amend('s.exported.value, s.local.name, s]', "s.exported.value, item.source ? 're-export:' + s.exported.name : s.local.name, s]");
            amend("if (module && s.type !== 'ImportSpecifier') return;\n        const name = s.imported?.name;",
              `const standard = module && n >= 35 && s.type === 'ImportDefaultSpecifier';
        if (module && !standard && s.type !== 'ImportSpecifier') return;
        const name = standard ? 'default' : s.imported?.name;`);
            amend("if (p.computed || p.kind !== 'init') missing(p);\n            const key = validKey(p, keyOf(p.key));",
              `if (module && n >= 35 && !p.computed && p.kind === 'get') {
              const key = validKey(p, keyOf(p.key));
              if (x.properties.some(other => other !== p && (other.computed || other.type === 'SpreadElement' || keyOf(other.key) === key))) missing(p);
              return object({ key, getter: local(p.value, key) });
            }
            if (p.computed || p.kind !== 'init') missing(p);
            const key = dataKey(p, keyOf(p.key));`);
            if (moduleBindings >= 36) {
              amend('    function invokeAt(x, chain) {', await fragment('page-bindings.js') + '\n    function invokeAt(x, chain) {');
              amend('if (newObject && !imports.has(simple) && !spec.constructors.includes(simple)) missing(x);',
                `if (newObject && !imports.has(simple) && !spec.constructors.includes(simple)) {
        if (x.arguments.length || c.type !== 'Identifier' || !recognitionAlias(simple)) missing(x);
        return send(x, 'create', { name: 'recognition', receiver: readName(c), args: array([]) });
      }`);
              amend('if (bound && newObject) missing(x);', `if (bound && newObject) missing(x);
      if (!bound && !newObject && !chain && !x.optional && preference(x, simple))
        return send(x, 'static', { name: simple, args: argsOf(x.arguments) });`);
              amend('if (module ? (spec.unsafe ?? []).includes(name) :',
                "if (module ? (spec.unsafe ?? []).includes(name) && !(name === 'write' && !frame.has(c.object.name) && writesRecord(c.object)) :");
              // Use the same scope for captured locals as the one the case will execute.
              amend('function cellsOf(f) {', 'function cellsOf(f, prepareCase) {');
              amend(' ? cellsOf(f) :', ' ? cellsOf(f, scopedArm) :');
              amend("const opens = y.type === 'BlockStatement'", `if (n >= 36 && y.type === 'SwitchCase') {
        const body = [...y.consequent];
        prepareCase(body);
        walk(y.test, nested, made, begins, theirs);
        walk(body, nested, made, begins, theirs);
        return;
      }
      const opens = y.type === 'BlockStatement'`);
              if (moduleBindings >= 37) {
                controller = await fragment('page-mount.js') + '\nconst moduleSyntax = syntax;\nlet mount;\n' + controller;
                amend('function writeController(spec, whole) {',
                  'function writeController(spec, whole, syntax = moduleSyntax, trial) {');
                amend('if (!owner) return;', 'if (!owner) return;\n  if (trial) owner.params = [mount.parent];');
                amend('const main = register(owner, owner.id.name);',
                  "const main = register(owner, trial ? 'mount-page' : owner.id.name);");
                amend('if (!error.unwritten) throw error;', `if (!error.unwritten) throw error;
    if (trial && error.unwritten === mount.write) trial.blocked = true;
    if (mount && !trial && module) mount.next = { node:error.unwritten.type, line:error.unwritten.loc.start.line };`);
                const unsafeWrite = "if (module && typeof name === 'string' && (spec.unsafe ?? []).includes(name)) missing(x);";
                amend(unsafeWrite, `if (module && mount?.write === x && !trial?.disabled) {
            const document = send(x, 'global', { name:'document' });
            const method = (receiver,name,...items) => send(x,'method',{receiver,name,optional:false,
              args:array(items.map(item => object({item})))});
            for (const attrs of mount.children) {
              const child = method(document,'createElement','div');
              for (const [key,value] of Object.entries(attrs)) method(child,'setAttribute',key,value);
              method(receiver,'append',child);
            }
            return receiver;
          }
          ` + unsafeWrite);
                if (moduleBindings >= 38) {
                  controller = await fragment('decision.js') + '\n' + controller;
                  amend('if (trial && error.unwritten === mount.write)', `if (module && !trial) rejected = error.unwritten;
    if (trial && error.unwritten === mount.write)`);
                  amend("const setting = op === 'requestAnimationFrame'", "const setting = op === spec.intervals?.set || op === 'requestAnimationFrame'");
                  const timer = "if (['requestAnimationFrame','cancelAnimationFrame','setTimeout','clearTimeout'].includes(simple)) {";
                  amend(timer,`if (module && spec.intervals && (simple === spec.intervals.set || simple === spec.intervals.clear)) {
          const [callback,delay] = x.arguments;
          const set = simple === spec.intervals.set;
          if (x.arguments.length !== (set ? 2 : 1) || x.arguments.some(arg=>arg.type==='SpreadElement') ||
              set && !spec.intervals.callbacks.includes(callback.type)) missing(x);
          return send(x,simple,{callback:valueOf(callback),...(set ? {after:valueOf(delay)} : {})},spec.intervals.provider);
        }
        ` + timer);
                  amend('return { n, sources: scenarios,','return { n, ...decision(selected.sej.$module,[]), sources: scenarios,');
                  if (moduleBindings >= 39) await repairController(amend, fragment);
                }
              }
            }
          }
        }
      }
      noDynamicSyntax('writing/controller.js', controller);
      const select = '  const original = moduleBoundary(selected);';
      assert.equal(writer.split(select).length, 2);
      writer = controller + '\n' + writer.replace(select, () =>
        '  const controller = writeController(selected.sej.$module.controller);\n  if (controller) return controller;\n' + select);
    }
    if (moduleBindings >= 31 && links) {
      // A module of which the plain rules write no complete export is read whole: its
      // statements as the port that loads it, each export as a port (revision 31).
      const after = '  const original = moduleBoundary(selected);\n';
      assert.equal(writer.split(after).length, 2);
      const fallback = moduleBindings >= 33 ? '(n >= 33 ? !request.cyclic : !Object.keys(ports).length)' : '!Object.keys(ports).length';
      writer = writer.replace(after, () => after + '  if (n >= 31 && holes.length && ' + fallback + ') {\n' +
        '    const whole = writeController(selected.sej.$module.controller, true);\n    if (whole) return whole;\n  }\n');
      if (moduleBindings >= 37) {
        const hook = '    const whole = writeController(selected.sej.$module.controller, true);';
        assert.equal(writer.split(hook).length,2);
        writer = writer.replace(hook, () => `    if (n >= 37) mount = pageMount(selected.sej.$module.pageMount);
` + hook).replace('if (whole) return whole;', () => `if (whole) return whole;
    if (mount) {
      // Prove the same operation with just this rule off, then on. A later
      // module refusal must not erase a completed, independent port.
      const {rule,body,parent,write,shellDigest,children,className,next} = mount;
      // Expose the node mounted by this port for an independent postcondition.
      const last = body[3];
      const slice = {body:[...body,{type:'ReturnStatement',argument:last.expression.arguments[0],
        loc:last.loc,start:last.start,end:last.end}]}, off = {disabled:true};
      const spec = selected.sej.$module.controller;
      writeController(spec,true,slice,off);
      const on = off.blocked && writeController(spec,true,slice,{});
      if (on) {
        const id = on.app.ports[on.original.call].source;
        mount.repair = {rule, finding:{code:rule.code,phase:rule.phase,receiver:rule.receiver,
          line:write.loc.start.line,owner:id,operation:write.left.property.name,guard:rule.guard},
          start:body[0].loc.start.line,end:body[3].loc.end.line, input:parent.name, shellDigest,
          children,className,source:on.sources[id],trace:on.trace[id],next};
      }
    }`);
        if (moduleBindings >= 38) {
          // A complete writing must still return independent evidence for
          // a previously learned port, even if the next gap has closed.
          const end = 'children,className,source:on.sources[id],trace:on.trace[id],next};\n      }\n    }';
          assert.equal(writer.split(end).length,2);
          writer = writer.replace('if (whole) return whole;', 'if (whole && (!mount || n < 38)) return whole;')
            .replace(end, () => end + '\n    if (whole) return { ...whole, ...(mount?.repair ? { repair:mount.repair } : {}) };');
        }
      }
    }
    modules.lower = modules.lower.replace(dispatch, () => writer + '\n' + dispatch);
    const index = (await readFile(path.join(ROOT, 'docs/frontend-kernel/writing/imports.js'), 'utf8')).replaceAll('\r\n', '\n');
    noDynamicSyntax('writing/imports.js', index);
    if (!links) modules.answer = 'if (request.moduleIndex) {\n' + index + '\n} else {\n' + modules.answer + '\n}';
    else {
      // One request reads a file with the files it links to: each is answered by the same two expressions, now a function's returns.
      const returned = (text, name) => {
        const open = '\n(function ' + name + '(';
        assert.equal(text.split(open).length, 2, 'The ' + name + ' expression changed');
        return text.replace(open, () => '\nreturn (function ' + name + '(');
      };
      let follow = (await readFile(path.join(ROOT, 'docs/frontend-kernel/writing/links.js'), 'utf8')).replaceAll('\r\n', '\n');
      if (moduleBindings >= 33) {
        // Preserve the fixed-point result for a ring. A declaration of the
        // imported name cannot prove that a recursive call has an answer.
        const rootPath = '  shared.path = root;';
        assert.equal(follow.split(rootPath).length, 2);
        follow = follow.replace(rootPath, () => rootPath + '\n  shared.cyclic = cycle.has(root);');
        if (moduleBindings >= 34) {
          const cycles = (await readFile(path.join(ROOT, 'docs/frontend-kernel/writing/cycles.js'), 'utf8')).replaceAll('\r\n', '\n');
          const write = '  const { answer, blocked } = write(root,';
          assert.equal(follow.split(write).length, 2);
          follow = follow.replace(write, () => (moduleBindings >= 39 ? guardCycles(cycles) : cycles) + '\n  if (revision >= 34 && shared.cyclic) shared.cyclic = recursiveImports();\n' + write);
        }
      }
      if (moduleBindings >= 30) {
        const tree = '{ path: to, syntax: globalThis.acorn.parse';
        assert.equal(follow.split(tree).length, 2);
        follow = follow.replace(tree, '{ path: to, digest: files.get(to).digest, syntax: globalThis.acorn.parse');
        const result = '  return { ...answer, ...outside(answer.written, blocked) };';
        assert.equal(follow.split(result).length, 2);
        follow = follow.replace(result, () => `  if (answer.written.controller) {
    // A measured page import covers only the same named export of that
    // dependency. Preserve all other diagnostics, including absent files.
    const { bindings } = answer.written.controller;
    const outstanding = blocked.filter(b => !(['incomplete dependency', 'missing export'].includes(b.reason) &&
      b.names?.length && b.names.every(name => bindings.some(link =>
        files.get(link.path)?.file === b.dependency && link.name === name))));
    return { ...answer, ...outside(answer.written, outstanding) };
  }
` + result);
      }
      if (moduleBindings >= 31) {
        // A JSON document a module imports is read as it loads: it is no file left to convert.
        const covered = "    const outstanding = blocked.filter(b => !(['incomplete dependency', 'missing export'].includes(b.reason) &&";
        assert.equal(follow.split(covered).length, 2);
        follow = follow.replace(covered, () => "    const outstanding = blocked.filter(b => !(b.reason === 'outside graph' && answer.written.controller.loads?.includes(b.dependency)) &&\n" +
          "      !(['incomplete dependency', 'missing export'].includes(b.reason) &&");
      }
      if (moduleBindings >= 35) {
        // Only bindNamespace produces a dotted local, after checking every
        // referenced export. An escaping namespace prevents whole writing.
        const filter = '    const outstanding = blocked.filter(b => ';
        assert.equal(follow.split(filter).length, 2);
        follow = follow.replace(filter, () => filter +
          "!(b.reason === 'namespace' && bindings.some(link => link.local.includes('.') && files.get(link.path)?.file === b.dependency)) &&\n      ");
      }
      if (moduleBindings>=39) {
        const filter='    const outstanding = blocked.filter(b => ';
        assert.equal(follow.split(filter).length,2);
        follow=follow.replace(filter,()=>filter+
          "!(b.reason==='side effects' && bindings.some(link=>link.sideEffect && files.get(link.path)?.file===b.dependency)) &&\n      ");
      }
      noDynamicSyntax('writing/links.js', follow);
      const measure = (await readFile(path.join(ROOT, 'docs/frontend-kernel/writing/measure.js'), 'utf8')).replaceAll('\r\n', '\n');
      noDynamicSyntax('writing/measure.js', measure);
      // A file is read with everything it links to, so its tree is laid out once for the rules that ask about the whole of it.
      const walk = (await readFile(path.join(ROOT, 'docs/frontend-kernel/writing/visit.js'), 'utf8')).replaceAll('\r\n', '\n');
      noDynamicSyntax('writing/visit.js', walk);
      const walked = /^  function visit\(node, apply\) \{\n(?:    .*\n)+  \}\n/m;
      assert.equal(modules.lower.split('function visit(').length, 2, 'The tree walk changed');
      assert.match(modules.lower, walked);
      modules.lower = modules.lower.replace(walked, () => walk);
      // A form or a place left as code names its file where that is not the file asked about.
      const swap = (from, to) => { assert.equal(modules.lower.split(from).length, 2, 'The writer changed: ' + from); modules.lower = modules.lower.replace(from, () => to); };
      if (moduleBindings>=39) swap("        const r = ruleFor(node);\n        if (node.computed)",`        if (n>=39 && ['constructor','prototype','__proto__'].includes(node.computed ? node.property.value : node.property.name))
          return scalar(hole(s,node));
        const r = ruleFor(node);
        if (node.computed)`);
      swap("n: r?.n ?? null, line: node.loc.start.line,", "n: r?.n ?? null, line: node.loc.start.line, ...(node.loc.source ? { file: node.loc.source } : {}),");
      swap("...(node.loc.source ? { file: node.loc.source } : {}),\n  });", "...(node.loc.source ? { file: node.loc.source } : {}),\n    ...(n >= 27 && node.loc.source ? { span: [node.start, node.end], ...(s.c.listener?.port ? { via: s.c.listener.port } : {}) } : {}),\n  });");
      swap("    mark(s, node, r, 'draw:listen');\n", "    mark(s, node, r, 'draw:listen');\n    if (n >= 27 && node.loc.source) s.c.forms[s.c.forms.length - 1].port = binding.port;\n");
      // A step a value is kept in is named as its other steps are, in kebab case (onHand → on-hand-1).
      swap("    const next = (c.counts.get(base) ?? 0) + 1;\n", "    if (n >= 27) base = kebab(base);\n    const next = (c.counts.get(base) ?? 0) + 1;\n");
      swap("    if (named.size) sources[source].named = [...named.values()];\n", "    if (named.size) sources[source].named = [...named.values(), ...(n >= 27 ? sources[source].named ?? [] : [])];\n");
      swap("sub.c.listener = { id: l.id, entry: as, reads: new Set() };", "sub.c.listener = { id: l.id, entry: as, reads: new Set(), port: l.port };");
      swap("line: node.loc.start.line, node: node.type,", "line: node.loc.start.line, ...(node.loc.source ? { file: node.loc.source } : {}), node: node.type,");
      swap("text: source.slice(node.start, node.end)", "text: (node.loc.source ? request.sourceOf(node.loc.source) : source).slice(node.start, node.end)");
      swap("return { n, sources, trace, holes, app: { state: {}, views, ports }, original };", "return { n, sources, trace, holes, app: { state: original.state ? { [original.state]: null } : {}, views, ports }, original };");
      if (moduleBindings >= 29) swap('return { n, sources, trace, holes, app: { state: original.state',
        'return { n, sources, trace, holes, ...(Object.keys(inspected).length ? { locals: inspected } : {}), app: { state: original.state');
      if (moduleBindings >= 37) swap('return { n, sources, trace, holes, ...(Object.keys(inspected)',
        'return { n, sources, trace, holes, ...(mount?.repair ? { repair:mount.repair } : {}), ...(Object.keys(inspected)');
      if (moduleBindings >= 38) swap('return { n, sources, trace, holes, ...(mount?.repair',
        'return { n, ...decision(selected.sej.$module,holes), sources, trace, holes, ...(mount?.repair');
      // The answer stands last: it is the program's value.
      const { answer } = modules;
      delete modules.answer;
      modules.measure = measure;
      // A project's entry is read as its own file, so what it writes is credited to it by name.
      assert.equal(answer.split('globalThis.acorn.parse(source, options)').length, 2, 'The answer changed');
      const located = answer.replace('globalThis.acorn.parse(source, options)', () => 'globalThis.acorn.parse(source, request.project && mapping.writes.revisions.at(-1).n >= 27 ? { ...options, sourceFile: request.path } : options)');
      modules.answer = 'globalThis.respond = function respond(request) {\nif (request.moduleIndex) {\n' + returned(index, 'moduleIndex')
        + '\n}\n' + returned(located, 'answer') + '\n};\n' + follow;
    }
  }
  if (typed) {
    // The pinned ESM plugin shares this sandbox's already verified Acorn.
    const plugin = typed.member.toString('utf8').replaceAll('\r\n','\n');
    const start = 'import * as acornNamespace from "acorn";', end = 'export {\n  tsPlugin\n};';
    assert.equal(plugin.split(start).length, 2);
    assert.equal(plugin.split(end).length, 2);
    const classic = plugin.replace(start, 'const acornNamespace = globalThis.acorn;').replace(end, '')
      .replace('"Cannot use new with import()"','"Invalid dynamic import"')
      .replace('"Trailing comma is not allowed in import()"','"Invalid import argument"');
    const erase = (await readFile(path.join(ROOT,'docs/frontend-kernel/reading/types.js'),'utf8')).replaceAll('\r\n','\n');
    noDynamicSyntax('TypeScript plugin', classic);
    noDynamicSyntax('reading/types.js', erase);
    const answer = modules.answer;
    delete modules.answer;
    modules.types = classic + '\n' + erase;
    modules.lower = modules.lower.replaceAll('/\\.m?js$/', '/\\.m?[jt]s$/');
    modules.answer = answer
      .replace('globalThis.acorn.parse(source, mapping.parser.options)', 'parseFile(request.file, source, mapping.parser.options, mapping.writes.revisions.at(-1).n)')
      .replace('globalThis.acorn.parse(source, request.project', 'parseFile(file, source, request.project')
      .replace('sourceFile: request.path } : options)', 'sourceFile: request.path } : options, revision ?? mapping.writes.revisions.at(-1).n)')
      .replace('globalThis.acorn.parse(files.get(to).source, { ...parser.options, sourceFile: to })', 'parseFile(to, files.get(to).source, { ...parser.options, sourceFile: to }, revision)')
      .replace("return out.join('/');", "return typedLink(out.join('/'), files);");
    assert.equal(modules.answer.split('parseFile(').length, 4);
    assert.ok(modules.answer.includes("typedLink(out.join('/'), files)"));
  }
  const guard = [
    "if (request.status !== 'READY' || request.memberDigest !== " + JSON.stringify(ACORN_DIGEST),
    " || request.archiveDigest !== " + JSON.stringify(archive.digest) + ") {",
    "  ({ contractId: 'agent-occurrence.v1', command: 'read-code-into-circuit', status: 'REFUSED',",
    "    code: request.status && request.status !== 'READY' ? request.status : 'DEPENDENCY_NOT_REALIZED' });",
    "} else {",
  ].join('\n');
  const bundle = [guard, acorn.toString('utf8'), ...Object.values(modules), '}'].join('\n;\n');
  const bundleDigest = 'sha256:' + sha256(bundle);
  const modulePins = Object.fromEntries(Object.entries(modules).map(([k, text]) => [k, 'sha256:' + sha256(text)]));
  const program = [
    { bind: 'script', invocation: 'new Script', arguments: [literal(bundle)] },
    { bind: 'answer', invocation: 'script.runInNewContext', arguments: [scope('sandbox'),
      literal({ timeout: links ? 60000 : 10000, contextCodeGeneration: { strings: false, wasm: false } })] },
  ];
  const operation = {
    operationId: 'read',
    meaning: 'Parse source as data with Acorn, then read and optionally write it using the pinned trusted mapping modules.',
    parameters: [{ name: 'sandbox', source: 'input', path: '' }],
    result: { from: 'answer' },
  };
  const dependency = {
    dependencyId: 'frontend-parser-v1',
    meaning: 'Digest-pinned Acorn UMD plus the separately SHA-256 pinned frontend detector and writer. Only this admitted trusted bundle is executed in memory; caller source is passed as data to Acorn.',
    objectGraphClosure: 'object-graph.v1',
    source: { url: ACORN_URL, documentationVersion: '8.19.2' },
    artifacts: [
      archive,
      ...(typed ? [types] : []),
      { id: 'frontend-parser-v1-trusted-bundle', bytes: Buffer.byteLength(bundle), digest: bundleDigest },
      ...Object.entries(modules).map(([key, value]) => ({
        id: 'frontend-parser-v1-' + key, bytes: Buffer.byteLength(value), digest: modulePins[key],
      })),
    ],
    runtimes: { node: { package: 'node:vm', export: 'Script' } },
    operations: [{ ...operation, programs: { node: program } }],
    bundleDigest,
  };
  const entry = {
    providerProfileId: 'frontend-parser-v1',
    language: 'node',
    module: 'node:vm',
    export: 'Script',
    effectClassification: 'observation',
    operations: [{ ...operation, program }],
  };
  const providerBytes = new Map([[ACORN_URL.split('/').at(-1), compressed], [ACORN_MEMBER, acorn]]);
  return { dependency, entry, modulePins, bundleDigest, providerBytes };
}

export async function prepareParser() {
  const result = await buildParserDeclaration();
  const { dependency, entry } = result;
  await mkdir(OUT, { recursive: true });
  await writeFile(path.join(OUT, 'frontend-parser-v1.dependency.json'), JSON.stringify(dependency, null, 2) + '\n');
  await writeFile(path.join(OUT, 'frontend-parser-v1.entry.json'), JSON.stringify(entry, null, 2) + '\n');
  return result;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const result = await prepareParser();
  console.log(JSON.stringify({ dependencyId: result.dependency.dependencyId, bundleDigest: result.bundleDigest,
    trustedModules: result.modulePins }, null, 2));
}
