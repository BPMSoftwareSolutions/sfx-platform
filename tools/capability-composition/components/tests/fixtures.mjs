// Test ports: the estate copy's declarations as the procedures saw them, and compilers that stand in for the
// estate's DSL compiler. The retained compiler replays the receipts the estate compiler gave each assembled DSL.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {sha256} from '../sql-json.mjs';

export const pkg = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8').replace(/^﻿/, ''));
export const sourceOf = file => fs.readFileSync(path.join(pkg, file), 'utf8').replace(/\r\n/g, '\n').trim();

const PLATFORM = new Set(['sfx-vault-host-read-port.v1', 'sfx-estate-credential-port.v1', 'sfx-vault-reference-open-port.v1', 'sfx-estate-run-statement-port.v1']);

/**
 * Estate model 34 of the copy: the four platform ports declared, none technical debt, the given capabilities
 * declared, the given content digests retained.
 */
export function estateCopy({capabilities = [], procedures = {}, retained = []} = {}) {
  return {
    currentModel: async () => 34,
    capabilityDeclared: async (namespaceId, capabilityId) =>
      namespaceId === 'sidefx:platform-capabilities' ? PLATFORM.has(capabilityId) : capabilities.includes(capabilityId),
    capabilityIsTechnicalDebt: async () => false,
    procedureDefinition: async name => procedures[name] ?? null,
    contentRetained: async digest => retained.includes(digest),
    capabilityInModel: async capabilityId => capabilities.includes(capabilityId),
  };
}

/** Replays the estate compiler's receipts for DSL it compiled, keyed by the DSL digest; anything else is refused. */
export function retainedCompiler(receipts) {
  return {
    compile: async source => receipts.get(sha256(source))
      ?? {status: 'REFUSED', diagnostics: [{code: 'TEST_DSL_NOT_RETAINED', message: 'no retained compile receipt for ' + sha256(source)}]},
  };
}

/** Compiles anything whose first line names a capability; for cases where compilation is not what is being tested. */
export const acceptingCompiler = {
  compile: async source => ({status: 'COMPILED', documentDigest: sha256('document:' + source),
    document: {capabilityId: /^capability (\S+)/.exec(source)?.[1] ?? null}, diagnostics: []}),
};
