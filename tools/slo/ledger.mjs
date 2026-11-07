// Evidence projections only. Classification and accepted-change identity belong to the estate.
import fs from 'node:fs';
import path from 'node:path';
import { attributions, digest, fail, sources, stableJson, validateEnvironment } from './catalogue.mjs';

export const observationSchema = 'sidefx.sli-observation.v2';
export const isoTime = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value));
export const text = value => typeof value === 'string' && value.trim().length > 0;
export const references = value => Array.isArray(value) && value.length > 0 && value.every(text);
const count = value => Number.isSafeInteger(value) && value >= 0;
const payload = observation => { const { file, ...body } = observation; return body; };

export function validateBinding(value, catalogues) {
  const catalogue = (Array.isArray(catalogues) ? catalogues : [catalogues]).find(item => item.version === value.catalogueVersion);
  if (!catalogue) fail('MEASUREMENT_VERSION_UNKNOWN', value.catalogueVersion);
  if (value.catalogueDigest !== digest(catalogue)) fail('MEASUREMENT_CATALOGUE_MISMATCH', value.catalogueVersion);
  validateEnvironment(value.environment);
  return catalogue;
}

export function validateObservation(observation, catalogues, origin = 'observation') {
  if (observation?.schema !== observationSchema) fail('OBSERVATION_SCHEMA_UNSUPPORTED', origin);
  const catalogue = validateBinding(observation, catalogues);
  const slo = catalogue.slos.find(candidate => candidate.id === observation.slo);
  if (!slo) fail('OBSERVATION_SLO_UNKNOWN', observation.slo);
  for (const key of ['observationId', 'eventId', 'subject']) if (!text(observation[key])) fail('OBSERVATION_IDENTITY_REQUIRED', key);
  for (const key of ['observedAt', 'recordedAt']) if (!isoTime(observation[key])) fail('OBSERVATION_TIME_INVALID', key);
  if (Date.parse(observation.recordedAt) < Date.parse(observation.observedAt)) fail('OBSERVATION_RECORDED_BEFORE_EVENT');
  if (!sources.includes(observation.source)) fail('OBSERVATION_SOURCE_INVALID', origin);
  if (!references(observation.evidence)) fail('OBSERVATION_EVIDENCE_REQUIRED', origin);
  const qualification = observation.qualification;
  if (!['eligible', 'out-of-scope', 'unverified'].includes(qualification?.status) || !text(qualification.reason) || !references(qualification.evidence)) fail('OBSERVATION_QUALIFICATION_REQUIRED', origin);
  if (observation.detail?.capabilityClass === 'demo' && qualification.status !== 'out-of-scope') fail('DEMO_EVIDENCE_OUT_OF_SCOPE');
  if (observation.supersedes && (!text(observation.supersedes) || !text(observation.correctionReason))) fail('CORRECTION_REASON_REQUIRED');
  if (slo.sli.kind === 'ratio') {
    if (observation.value !== undefined) fail('OBSERVATION_VALUE_UNEXPECTED', origin);
    const { good = 0, bad = 0, excluded = 0 } = observation;
    if (![good, bad, excluded].every(count)) fail('OBSERVATION_COUNTS_INVALID', origin);
    if (good + bad + excluded === 0) fail('OBSERVATION_EMPTY', origin);
    if (bad > 0 && !attributions.includes(observation.attribution)) fail('OBSERVATION_ATTRIBUTION_REQUIRED', origin);
    if (excluded > 0 && (slo.id !== 'PLT-BROWSER-AVAILABILITY' || !text(observation.exclusion?.owner) || !text(observation.exclusion?.reason) || !references(observation.exclusion?.evidence))) fail('EXCLUSION_AUTHORITY_REQUIRED');
  } else {
    if (['good', 'bad', 'excluded'].some(key => observation[key] !== undefined)) fail('OBSERVATION_COUNTS_UNEXPECTED', origin);
    if (typeof observation.value !== 'number' || !Number.isFinite(observation.value) || observation.value < 0) fail('OBSERVATION_VALUE_INVALID', origin);
  }
  if (slo.id === 'PLT-CHANGE-INDEPENDENCE') {
    const change = observation.change;
    if (observation.source !== 'acceptance' || qualification.status !== 'eligible' || !text(change?.acceptedChangeId)) fail('ACCEPTED_CHANGE_REQUIRED');
    if ((observation.good ?? 0) + (observation.bad ?? 0) !== 1 || (observation.excluded ?? 0) !== 0) fail('ACCEPTED_CHANGE_UNIT_INVALID');
    if (observation.eventId !== change.acceptedChangeId) fail('ACCEPTED_CHANGE_IDENTITY_MISMATCH');
    if (!['estate-only', 'implementation-change'].includes(change.classification) || !text(change.classificationReceipt)) fail('CHANGE_CLASSIFICATION_REQUIRED');
    if ((change.classification === 'estate-only') !== (observation.good === 1)) fail('CHANGE_CLASSIFICATION_MISMATCH');
    if (slo.measurement.implementationComponents) {
      const components = change.requiredImplementationChanges;
      if (!Array.isArray(components) || new Set(components).size !== components.length || components.some(component => !slo.measurement.implementationComponents.includes(component))) fail('CHANGE_IMPLEMENTATION_COMPONENTS_REQUIRED');
      if ((components.length === 0) !== (change.classification === 'estate-only')) fail('CHANGE_IMPLEMENTATION_CLASSIFICATION_MISMATCH');
    }
    for (const key of ['acceptanceReceipts', 'estateRevisions', 'deliveryReceipts', 'acceptanceResults']) if (!references(change[key])) fail('CHANGE_EVIDENCE_REQUIRED', key);
    for (const component of ['consumer', 'host', 'kernel']) {
      const build = change.buildIdentities?.[component];
      if (!text(build?.before) || !text(build?.after) || !references(build?.evidence)) fail('CHANGE_BUILD_IDENTITY_REQUIRED', component);
    }
  }
  return observation;
}

const eventKey = observation => stableJson([observation.slo, observation.source, observation.environment, observation.catalogueVersion, observation.eventId]);

// Exact replays are idempotent; conflicts, forks and relabelled duplicates are refused.
export function uniqueObservations(observations, catalogues) {
  const byId = new Map();
  for (const observation of observations) {
    validateObservation(observation, catalogues);
    const prior = byId.get(observation.observationId);
    if (prior && stableJson(payload(prior)) !== stableJson(payload(observation))) fail('OBSERVATION_ID_CONFLICT', observation.observationId);
    byId.set(observation.observationId, prior ?? observation);
  }
  const events = new Map(), successors = new Set();
  for (const observation of [...byId.values()].sort((a, b) => Date.parse(a.recordedAt) - Date.parse(b.recordedAt))) {
    const key = eventKey(observation);
    if (observation.supersedes) {
      const prior = byId.get(observation.supersedes);
      if (!prior || eventKey(prior) !== key || prior.observedAt !== observation.observedAt || Date.parse(prior.recordedAt) >= Date.parse(observation.recordedAt)) fail('CORRECTION_BASIS_INVALID');
      if (successors.has(prior.observationId)) fail('CORRECTION_FORK');
      successors.add(prior.observationId);
      if (events.get(key) !== prior.observationId) fail('CORRECTION_BASIS_INVALID');
    } else if (events.has(key)) fail('MEASUREMENT_EVENT_DUPLICATE', observation.eventId);
    events.set(key, observation.observationId);
  }
  return [...byId.values()];
}

export function observationsAt(observations, asOf) {
  const known = observations.filter(observation => Date.parse(observation.recordedAt) <= new Date(asOf).getTime());
  const superseded = new Set(known.map(observation => observation.supersedes).filter(Boolean));
  return known.filter(observation => !superseded.has(observation.observationId));
}

export function readObservations(directories, catalogues) {
  const observations = [];
  for (const directory of new Set(directories)) {
    if (!fs.existsSync(directory)) continue;
    for (const name of fs.readdirSync(directory).sort()) {
      if (!name.endsWith('.json')) continue;
      const file = path.join(directory, name);
      let parsed;
      try { parsed = JSON.parse(fs.readFileSync(file, 'utf8')); }
      catch (error) { fail('OBSERVATION_FILE_INVALID', `${file} ${error.message}`); }
      observations.push({ ...validateObservation(parsed, catalogues, file), file });
    }
  }
  return uniqueObservations(observations, catalogues);
}

export function observationFileName(observation) {
  return `${observation.observedAt.slice(0, 10)}-${observation.slo.toLowerCase()}-${digest(observation.observationId).slice(7, 31)}.json`;
}

export function writeObservation(directory, observation, catalogues) {
  const existing = readObservations([directory], catalogues);
  uniqueObservations([...existing, observation], catalogues);
  const prior = existing.find(item => item.observationId === observation.observationId);
  if (prior) return prior.file;
  fs.mkdirSync(directory, { recursive: true });
  const file = path.join(directory, observationFileName(observation));
  fs.writeFileSync(file, `${JSON.stringify(payload(observation), null, 2)}\n`, { flag: 'wx' });
  return file;
}
