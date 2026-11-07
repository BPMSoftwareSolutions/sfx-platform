// Offline consistency check over an estate assessment and a declarative policy.
// No source-code inference, capability execution, ledger writes or authority grants.
import fs from 'node:fs';
import path from 'node:path';
import { digest, fail, repoRoot, stableJson } from './catalogue.mjs';
import { isoTime, text } from './ledger.mjs';
import { comparisonBinding, verifyComparison } from '../reconcile/comparison.mjs';

export const admissionPolicyPath = path.join(repoRoot, 'docs/sla/change-admission-policy.v1.json');
export function readAdmissionPolicy(file = admissionPolicyPath) {
  const policy = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (policy.schema !== 'sidefx.change-admission-policy.v1' || !text(policy.version)) fail('ADMISSION_POLICY_INVALID');
  for (const [key, fact] of Object.entries(policy.facts ?? {})) {
    if (!Array.isArray(fact.values) || !fact.values.length || !fact.values.every(text) || !Array.isArray(fact.evidence) || !fact.evidence.every(text)) fail('ADMISSION_FACT_INVALID', key);
  }
  const checkExpression = expression => {
    if (!expression || Object.keys(expression).some(key => !['all', 'any', 'fact', 'in'].includes(key))) fail('ADMISSION_RULE_INVALID');
    if (Object.hasOwn(expression, 'all') || Object.hasOwn(expression, 'any')) {
      if (Object.keys(expression).length !== 1) fail('ADMISSION_RULE_INVALID');
      const nested = expression.all ?? expression.any;
      if (!Array.isArray(nested)) fail('ADMISSION_RULE_INVALID');
      nested.forEach(checkExpression);
    } else if (Object.keys(expression).length !== 2 || !policy.facts[expression.fact] || !Array.isArray(expression.in) || !expression.in.length || expression.in.some(value => !policy.facts[expression.fact].values.includes(value))) fail('ADMISSION_RULE_INVALID');
  };
  if (!policy.rules?.length || !policy.classificationRules?.length || !Array.isArray(policy.unevidencedValues)) fail('ADMISSION_POLICY_INVALID');
  const ids = new Set();
  for (const rule of policy.rules) {
    if (!text(rule.id) || ids.has(rule.id) || !text(rule.disposition) || typeof rule.admissible !== 'boolean' || !rule.obligations?.every(text)) fail('ADMISSION_RULE_INVALID');
    ids.add(rule.id); checkExpression(rule.when);
  }
  for (const rule of policy.classificationRules) { if (!text(rule.classification)) fail('ADMISSION_RULE_INVALID'); checkExpression(rule.when); }
  return policy;
}

export function matches(expression, facts) {
  if (expression.all) return expression.all.every(part => matches(part, facts));
  if (expression.any) return expression.any.some(part => matches(part, facts));
  return expression.in.includes(facts[expression.fact]);
}

export function checkChange(assessment, policy = readAdmissionPolicy(), { asOf = new Date(), comparison } = {}) {
  if (assessment?.schema !== 'sidefx.change-assessment.v1') fail('CHANGE_ASSESSMENT_SCHEMA_INVALID');
  for (const key of ['candidateId', 'candidateRevision', 'issuer', 'actor', 'assessmentReceipt']) if (!text(assessment[key])) fail('CHANGE_ASSESSMENT_IDENTITY_REQUIRED', key);
  const sha = /^sha256:[a-f0-9]{64}$/;
  for (const key of ['candidateDigest', 'inventoryDigest', 'bindingsDigest']) if (!sha.test(assessment[key] ?? '')) fail('CHANGE_ASSESSMENT_DIGEST_REQUIRED', key);
  if (assessment.policyDigest !== digest(policy)) fail('CHANGE_ASSESSMENT_POLICY_MISMATCH');
  const at = new Date(asOf).getTime();
  if (!Number.isFinite(at) || !isoTime(assessment.assessedAt) || !isoTime(assessment.validUntil) || Date.parse(assessment.assessedAt) > at || Date.parse(assessment.validUntil) <= at) fail('CHANGE_ASSESSMENT_NOT_CURRENT');
  const facts = assessment.facts;
  if (!facts || Object.keys(facts).some(key => !policy.facts[key])) fail('CHANGE_ASSESSMENT_FACT_INVALID');
  for (const [key, specification] of Object.entries(policy.facts)) {
    if (!specification.values.includes(facts[key])) fail('CHANGE_ASSESSMENT_FACT_INVALID', key);
    if (!policy.unevidencedValues.includes(facts[key])) {
      for (const required of specification.evidence) if (!text(assessment.evidence?.[key]?.[required])) fail('CHANGE_ASSESSMENT_EVIDENCE_REQUIRED', `${key}.${required}`);
    }
  }
  const comparisonReference = assessment.evidence.integration.comparisonReceipt;
  if (comparison !== undefined) {
    verifyComparison(comparison);
    if (comparisonReference !== comparison.receiptDigest) fail('CHANGE_COMPARISON_RECEIPT_MISMATCH');
    if (stableJson(assessment.comparisonScope) !== stableJson(comparisonBinding(comparison))) fail('CHANGE_COMPARISON_SCOPE_MISMATCH');
    if (!comparison.scope.pathCount) fail('CHANGE_COMPARISON_EMPTY_SCOPE');
    if ((facts.integration === 'already-integrated') !== comparison.summaries[0].matchesScope) fail('CHANGE_COMPARISON_FACT_MISMATCH');
  } else if (comparisonReference.startsWith('sha256:') || assessment.comparisonScope !== undefined) fail('CHANGE_COMPARISON_FILE_REQUIRED');
  const rule = policy.rules.find(rule => matches(rule.when, facts));
  const classification = policy.classificationRules.find(rule => matches(rule.when, facts));
  if (!rule || !classification) fail('CHANGE_ASSESSMENT_NO_RULE');
  return {
    schema: 'sidefx.change-disposition-check.v1', candidateId: assessment.candidateId, candidateRevision: assessment.candidateRevision,
    candidateDigest: assessment.candidateDigest, asOf: new Date(at).toISOString(), policyDigest: digest(policy), assessmentDigest: digest(assessment),
    inventoryDigest: assessment.inventoryDigest, bindingsDigest: assessment.bindingsDigest,
    disposition: rule.disposition, ruleId: rule.id, locallyQualified: rule.admissible, authoritative: false,
    projectedClassification: classification.classification, obligations: rule.obligations,
    unresolvedFacts: Object.entries(facts).filter(([, value]) => ['unknown', 'missing'].includes(value)).map(([key]) => key),
    assessmentReceipt: assessment.assessmentReceipt,
    ...(comparison ? { comparisonReceipt: comparison.receiptDigest, comparisonScope: comparisonBinding(comparison) } : {}),
  };
}
