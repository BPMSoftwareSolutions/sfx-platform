import { digest, effectiveAt, environmentKey, fail, stableJson, windowBounds } from './catalogue.mjs';
import { observationsAt, uniqueObservations } from './ledger.mjs';
import { reconcileChanges } from './accepted-changes.mjs';

const sum = (observations, key) => observations.reduce((total, observation) => total + (observation[key] ?? 0), 0);
const percent = value => `${Number((value * 100).toFixed(3))}%`;
const cell = value => String(value).replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' ');

export function evaluate(catalogue, observations, { asOf = new Date(), catalogues = [catalogue], changeRegister = null } = {}) {
  const at = new Date(asOf);
  if (!Number.isFinite(at.getTime()) || at < new Date(effectiveAt(catalogue))) fail('CATALOGUE_NOT_EFFECTIVE');
  const selected = catalogues.find(item => item.version === catalogue.version);
  if (!selected || digest(selected) !== digest(catalogue)) fail('CATALOGUE_SNAPSHOT_MISMATCH');
  const known = observationsAt(uniqueObservations(observations, catalogues), at);
  const revisionObservations = known.filter(observation => observation.catalogueVersion === catalogue.version);
  const slos = catalogue.slos.flatMap(slo => {
    const bounds = windowBounds(slo, catalogue, at);
    const window = { kind: bounds.kind, days: bounds.days ?? null, from: bounds.from.toISOString(), to: bounds.to.toISOString() };
    const inWindow = revisionObservations.filter(observation => observation.slo === slo.id && Date.parse(observation.observedAt) >= bounds.from.getTime() && Date.parse(observation.observedAt) <= bounds.to.getTime());
    const groups = new Map();
    for (const observation of inWindow) {
      const key = stableJson([observation.source, observation.environment]);
      if (!groups.has(key)) groups.set(key, { source: observation.source, environment: observation.environment, records: [] });
      groups.get(key).records.push(observation);
    }
    if (![...groups.values()].some(group => environmentKey(group.environment) === environmentKey(catalogue.governedEnvironment))) {
      groups.set('empty-governed', { source: slo.id === 'PLT-CHANGE-INDEPENDENCE' ? 'acceptance' : null, environment: catalogue.governedEnvironment, records: [] });
    }
    return [...groups.values()].sort((a, b) => stableJson([a.environment, a.source]).localeCompare(stableJson([b.environment, b.source]))).map(group => {
      const eligible = group.records.filter(record => record.qualification.status === 'eligible');
      const unverified = group.records.filter(record => record.qualification.status === 'unverified');
      const base = {
        id: slo.id, title: slo.title, kind: slo.sli.kind, unit: slo.sli.unit, measurement: slo.measurement.status, window,
        source: group.source, environment: group.environment, governed: environmentKey(group.environment) === environmentKey(catalogue.governedEnvironment),
        observations: eligible.length,
        withheld: group.records.filter(record => record.qualification.status !== 'eligible').map(record => ({ observationId: record.observationId, status: record.qualification.status, reason: record.qualification.reason, evidence: record.qualification.evidence })),
        evidence: eligible.map(record => ({ observationId: record.observationId, eventId: record.eventId, references: record.evidence })),
      };
      if (slo.sli.kind === 'ratio') {
        const good = sum(eligible, 'good'), bad = sum(eligible, 'bad'), excluded = sum(eligible, 'excluded');
        const classified = good + bad, minimum = slo.objective.minimum;
        const coverage = slo.id === 'PLT-CHANGE-INDEPENDENCE' ? reconcileChanges(eligible, changeRegister, { catalogue, environment: group.environment, window }) : null;
        const total = coverage ? coverage.denominator : classified;
        const complete = !unverified.length && (!coverage || (coverage.complete && coverage.unclassified === 0));
        const allowedBad = total === null ? null : Math.floor(total * (1 - minimum) + 1e-9);
        const badAttribution = {};
        for (const record of eligible) if (record.bad > 0) badAttribution[record.attribution] = (badAttribution[record.attribution] ?? 0) + record.bad;
        const status = !complete ? (bad > 0 && allowedBad !== null && bad > allowedBad ? 'breached' : group.records.length || total > 0 || unverified.length ? 'incomplete' : 'unevaluated')
          : total === 0 ? 'unevaluated' : bad <= allowedBad ? 'met' : 'breached';
        return { ...base, objective: { minimum }, good, bad, excluded, classified, total, coverage, complete, allowedBad,
          attainment: complete && total ? good / total : null, remainingBad: allowedBad === null ? null : allowedBad - bad,
          toleranceAt: minimum < 1 ? Math.ceil(1 / (1 - minimum) - 1e-6) : null, badAttribution, status };
      }
      const values = eligible.map(record => record.value).sort((a, b) => a - b);
      const quantile = slo.objective.quantile ?? 1;
      const measured = values.length ? values[Math.max(1, Math.ceil(quantile * values.length)) - 1] : null;
      return { ...base, objective: { maximum: slo.objective.maximum, quantile, unit: slo.objective.unit }, values: values.length, measured,
        worst: values.length ? values.at(-1) : null, status: measured !== null && measured > slo.objective.maximum ? 'breached' : unverified.length ? 'incomplete' : measured === null ? 'unevaluated' : 'met' };
    });
  });
  const summary = { met: 0, breached: 0, incomplete: 0, unevaluated: 0 };
  for (const slo of slos.filter(item => item.governed)) summary[slo.status]++;
  return { schema: 'sidefx.slo-report.v2', asOf: at.toISOString(), product: catalogue.product, catalogueVersion: catalogue.version,
    catalogueDigest: digest(catalogue), effectiveFrom: catalogue.effectiveFrom, effectiveAt: effectiveAt(catalogue),
    inputs: { observationsDigest: digest(known.map(({ file, ...record }) => record).sort((a, b) => a.observationId.localeCompare(b.observationId))), acceptedChangeRegisterDigest: changeRegister ? digest(changeRegister) : null },
    otherRevisionObservations: known.length - revisionObservations.length, slos, summary };
}

export function renderMarkdown(report) {
  const lines = ['# SLO attainment report', '', `Product: ${report.product}  `,
    `Catalogue: ${report.catalogueVersion} (${report.catalogueDigest}), effective ${report.effectiveAt}  `, `As of: ${report.asOf}  `,
    `Input digests: ${cell(stableJson(report.inputs))}  `,
    `Governed measurement groups: Met ${report.summary.met} · Breached ${report.summary.breached} · Incomplete ${report.summary.incomplete} · Unevaluated ${report.summary.unevaluated}`, '',
    'Groups are independent measurements, not a product-wide success score. Other environments do not contribute to this summary.', '',
    '| Objective | Source | Environment | Target | Window | Good | Bad | Excluded | Denominator | Unclassified | Attainment | Status |',
    '| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |'];
  for (const slo of report.slos) {
    const target = slo.kind === 'ratio' ? `≥ ${percent(slo.objective.minimum)}` : `≤ ${slo.objective.maximum} ${slo.objective.unit} at p${Math.round(slo.objective.quantile * 100)}`;
    const window = slo.window.kind === 'cumulative' ? `since ${report.effectiveFrom}` : `${slo.window.days} days`;
    const attainment = slo.kind === 'ratio' ? slo.attainment === null ? '—' : percent(slo.attainment) : slo.measured === null ? '—' : `${slo.measured} ${slo.objective.unit}`;
    lines.push(`| ${[`${slo.id} ${slo.title}`, slo.source ?? 'none', `${slo.environment.name}${slo.governed ? '' : ' (outside governed environment)'}`, target, window, slo.good ?? '—', slo.bad ?? '—', slo.excluded ?? '—', slo.total ?? '—', slo.coverage?.unclassified ?? '—', attainment, slo.status].map(cell).join(' | ')} |`);
  }
  lines.push('', '## Evidence and coverage', '');
  for (const slo of report.slos) {
    const label = `${slo.id} / ${slo.source ?? 'none'} / ${slo.environment.name}`;
    lines.push(`- **${cell(label)}:** ${slo.status}; measurement ${slo.measurement}; targets ${cell(stableJson(slo.environment))}.`);
    if (slo.coverage) lines.push(`  Coverage: ${cell(slo.coverage.reason ?? `${slo.coverage.classified} classified of ${slo.coverage.denominator}; ${slo.coverage.unclassified} unclassified`)}.`);
    if (slo.kind === 'ratio' && slo.toleranceAt) lines.push(`  One exception requires ${slo.toleranceAt} measured units; remaining allowance ${slo.remainingBad ?? 'unknown'}.`);
    for (const record of slo.withheld) lines.push(`  Withheld ${cell(record.observationId)} (${record.status}): ${cell(record.reason)}; ${record.evidence.map(cell).join(', ')}.`);
    for (const evidence of slo.evidence) lines.push(`  Evidence ${cell(evidence.observationId)}: ${evidence.references.map(cell).join(', ')}.`);
  }
  if (report.otherRevisionObservations) lines.push('', `${report.otherRevisionObservations} observations belong to other catalogue revisions and were not rescored. Select their revision to report them.`);
  return `${lines.join('\n')}\n`;
}
