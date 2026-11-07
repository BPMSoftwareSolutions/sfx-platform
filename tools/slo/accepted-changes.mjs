// Consume a complete estate readback. This module does not accept or classify changes.
import fs from 'node:fs';
import { environmentKey, fail } from './catalogue.mjs';
import { isoTime, references, text, validateBinding } from './ledger.mjs';

export function validateChangeRegister(register, catalogues) {
  if (register?.schema !== 'sidefx.accepted-change-register.v1') fail('CHANGE_REGISTER_SCHEMA_UNSUPPORTED');
  validateBinding(register, catalogues);
  if (!text(register.snapshotId) || !text(register.authority) || !references(register.evidence)) fail('CHANGE_REGISTER_PROVENANCE_REQUIRED');
  const coverage = register.coverage;
  if (!isoTime(coverage?.from) || !isoTime(coverage?.through) || Date.parse(coverage.from) > Date.parse(coverage.through) || typeof coverage.complete !== 'boolean') fail('CHANGE_REGISTER_COVERAGE_INVALID');
  if (!Array.isArray(register.changes)) fail('CHANGE_REGISTER_ENTRIES_REQUIRED');
  const ids = new Set();
  for (const change of register.changes) {
    if (!text(change.acceptedChangeId) || !isoTime(change.acceptedAt) || !text(change.acceptanceReceipt)) fail('CHANGE_REGISTER_ENTRY_INVALID');
    if (ids.has(change.acceptedChangeId)) fail('ACCEPTED_CHANGE_DUPLICATE', change.acceptedChangeId);
    ids.add(change.acceptedChangeId);
    if (Date.parse(change.acceptedAt) < Date.parse(coverage.from) || Date.parse(change.acceptedAt) > Date.parse(coverage.through)) fail('CHANGE_OUTSIDE_REGISTER_COVERAGE');
  }
  return register;
}

export function readChangeRegister(file, catalogues) {
  if (!file) return null;
  return validateChangeRegister(JSON.parse(fs.readFileSync(file, 'utf8')), catalogues);
}

export function reconcileChanges(observations, register, { catalogue, environment, window }) {
  if (!register) return { denominator: null, classified: observations.length, unclassified: null, complete: false, reason: 'accepted-change register missing' };
  validateChangeRegister(register, catalogue);
  if (environmentKey(register.environment) !== environmentKey(environment)) fail('CHANGE_REGISTER_ENVIRONMENT_MISMATCH');
  const from = Date.parse(window.from), to = Date.parse(window.to);
  const changes = register.changes.filter(change => Date.parse(change.acceptedAt) >= from && Date.parse(change.acceptedAt) <= to);
  const entries = new Map(changes.map(change => [change.acceptedChangeId, change]));
  for (const observation of observations) {
    const entry = entries.get(observation.change.acceptedChangeId);
    if (!entry || Date.parse(entry.acceptedAt) !== Date.parse(observation.observedAt) || !observation.change.acceptanceReceipts.includes(entry.acceptanceReceipt)) fail('CHANGE_NOT_IN_REGISTER', observation.change.acceptedChangeId);
  }
  const complete = register.coverage.complete && Date.parse(register.coverage.from) <= from && Date.parse(register.coverage.through) >= to;
  return { snapshotId: register.snapshotId, denominator: changes.length, classified: observations.length, unclassified: changes.length - observations.length,
    complete, reason: complete ? null : 'accepted-change register does not cover the entire reporting window' };
}
