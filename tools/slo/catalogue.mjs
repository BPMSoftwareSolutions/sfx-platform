// The SLO catalogue is the machine-readable mirror of docs/sla/product-sla.md.
// It defines what each objective measures; it never states attainment.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const cataloguePath = path.join(repoRoot, 'docs', 'sla', 'slo-catalogue.json');
export const ledgerDirectory = path.join(repoRoot, 'docs', 'sla', 'ledger');
export const historyDirectory = path.join(repoRoot, 'docs', 'sla', 'catalogues');

export const sources = ['retained-record', 'release-automation', 'acceptance', 'probe', 'manual'];
export const attributions = ['platform', 'dependency', 'unclassified'];
export const measurementStatuses = ['implemented', 'acceptance-only', 'declared'];

const sloId = /^PLT-[A-Z0-9]+(?:-[A-Z0-9]+)*$/;
const windowSpec = /^(?:cumulative|[1-9]\d{0,2}d)$/;
const day = /^\d{4}-\d{2}-\d{2}$/;
const text = value => typeof value === 'string' && value.trim().length > 0;

export function fail(code, detail) {
  throw Object.assign(new Error(detail ? `${code}: ${detail}` : code), { code });
}

export const stableJson = value => JSON.stringify(value, (_key, item) => item && typeof item === 'object' && !Array.isArray(item)
  ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);
export const digest = value => `sha256:${createHash('sha256').update(stableJson(value)).digest('hex')}`;
export const measurementBinding = catalogue => ({ catalogueVersion: catalogue.version, catalogueDigest: digest(catalogue) });
export const effectiveAt = catalogue => catalogue.effectiveAt ?? `${catalogue.effectiveFrom}T00:00:00Z`;
export const environmentKey = environment => stableJson(environment);

export function validateEnvironment(environment) {
  if (!text(environment?.name)) fail('ENVIRONMENT_REQUIRED');
  for (const field of ['hostedBrowserOrigin', 'apiOrigin', 'desktopCatalogUrl']) {
    try { if (!['http:', 'https:'].includes(new URL(environment[field]).protocol)) throw new Error(); }
    catch { fail('ENVIRONMENT_TARGET_INVALID', field); }
  }
  return environment;
}

export function validateCatalogue(catalogue) {
  if (catalogue?.schema !== 'sidefx.slo-catalogue.v1') fail('CATALOGUE_SCHEMA_UNSUPPORTED');
  if (!text(catalogue.version)) fail('CATALOGUE_VERSION_REQUIRED');
  if (!text(catalogue.product)) fail('CATALOGUE_PRODUCT_REQUIRED');
  if (!day.test(catalogue.effectiveFrom ?? '') || Number.isNaN(Date.parse(catalogue.effectiveFrom))) fail('CATALOGUE_EFFECTIVE_DATE_INVALID');
  if (Number.isNaN(Date.parse(effectiveAt(catalogue)))) fail('CATALOGUE_EFFECTIVE_TIME_INVALID');
  validateEnvironment(catalogue.governedEnvironment);
  if (!Array.isArray(catalogue.slos) || catalogue.slos.length === 0) fail('CATALOGUE_SLOS_REQUIRED');
  const seen = new Set();
  for (const slo of catalogue.slos) {
    if (!sloId.test(slo?.id ?? '')) fail('SLO_ID_INVALID', String(slo?.id));
    if (seen.has(slo.id)) fail('SLO_ID_DUPLICATE', slo.id);
    seen.add(slo.id);
    for (const key of ['title', 'surface', 'owner']) if (!text(slo[key])) fail('SLO_FIELD_REQUIRED', `${slo.id}.${key}`);
    if (!windowSpec.test(slo.window ?? '')) fail('SLO_WINDOW_INVALID', slo.id);
    if (!['ratio', 'bound'].includes(slo.sli?.kind)) fail('SLO_SLI_KIND_INVALID', slo.id);
    if (!text(slo.sli.unit)) fail('SLO_SLI_UNIT_REQUIRED', slo.id);
    if (slo.sli.kind === 'ratio') {
      for (const key of ['good', 'bad']) if (!text(slo.sli[key])) fail('SLO_SLI_DEFINITION_REQUIRED', `${slo.id}.${key}`);
      const minimum = slo.objective?.minimum;
      if (typeof minimum !== 'number' || !(minimum > 0 && minimum <= 1)) fail('SLO_OBJECTIVE_MINIMUM_INVALID', slo.id);
    } else {
      const maximum = slo.objective?.maximum, quantile = slo.objective?.quantile ?? 1;
      if (typeof maximum !== 'number' || !Number.isFinite(maximum) || maximum < 0) fail('SLO_OBJECTIVE_MAXIMUM_INVALID', slo.id);
      if (typeof quantile !== 'number' || !(quantile > 0 && quantile <= 1)) fail('SLO_OBJECTIVE_QUANTILE_INVALID', slo.id);
      if (!text(slo.objective.unit)) fail('SLO_OBJECTIVE_UNIT_REQUIRED', slo.id);
    }
    if (!Array.isArray(slo.evidence) || slo.evidence.length === 0 || !slo.evidence.every(text)) fail('SLO_EVIDENCE_REQUIRED', slo.id);
    if (!measurementStatuses.includes(slo.measurement?.status)) fail('SLO_MEASUREMENT_STATUS_INVALID', slo.id);
    if (!text(slo.measurement.method)) fail('SLO_MEASUREMENT_METHOD_REQUIRED', slo.id);
  }
  return catalogue;
}

export function readCatalogue(file = cataloguePath) {
  let parsed;
  try { parsed = JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) { fail('CATALOGUE_FILE_INVALID', `${file} ${error.message}`); }
  return validateCatalogue(parsed);
}

// Retained snapshots, not the latest policy, are the authority for old measurements.
export function readCatalogueHistory(directory = historyDirectory, current = readCatalogue()) {
  const catalogues = fs.readdirSync(directory).filter(name => name.endsWith('.json')).map(name => readCatalogue(path.join(directory, name)));
  const versions = new Set();
  for (const catalogue of catalogues) {
    if (versions.has(catalogue.version)) fail('CATALOGUE_VERSION_DUPLICATE', catalogue.version);
    versions.add(catalogue.version);
  }
  const pinned = catalogues.find(catalogue => catalogue.version === current.version);
  if (!pinned || digest(pinned) !== digest(current)) fail('CATALOGUE_SNAPSHOT_MISMATCH', current.version);
  return catalogues.sort((a, b) => Date.parse(effectiveAt(a)) - Date.parse(effectiveAt(b)));
}

export function selectCatalogue(catalogues, asOf, version) {
  const at = new Date(asOf).getTime();
  if (!Number.isFinite(at)) fail('AS_OF_INVALID');
  const eligible = catalogues.filter(catalogue => Date.parse(effectiveAt(catalogue)) <= at);
  const selected = version ? eligible.find(catalogue => catalogue.version === version) : eligible.at(-1);
  if (!selected) fail('CATALOGUE_NOT_EFFECTIVE', version ?? String(asOf));
  return selected;
}

// The window an objective is evaluated over, ending at asOf. Rolling windows may
// reach before the effective date; the cumulative window starts there.
export function windowBounds(slo, catalogue, asOf) {
  const to = new Date(asOf);
  if (Number.isNaN(to.getTime())) fail('AS_OF_INVALID');
  if (slo.window === 'cumulative') return { kind: 'cumulative', from: new Date(`${catalogue.effectiveFrom}T00:00:00Z`), to };
  const days = Number(slo.window.slice(0, -1));
  return { kind: 'rolling', days, from: new Date(to.getTime() - days * 86400000), to };
}
