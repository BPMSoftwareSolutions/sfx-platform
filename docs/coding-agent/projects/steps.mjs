// Transform the current catalogue editor's steps, retaining unrelated changes and normal arrangements.
// Project identity is the retained creation run. Ownership comes from evidence.run.principal_id.
import { createHash } from 'node:crypto';
import { statement as streamStatement } from '../follow-agent-conversations/form.mjs';
const lit = value => ({ op: 'literal', value });
const path = (path, from) => ({ op: 'path', path, ...(from ? { from } : {}) });
const eq = (left, value) => ({ op: 'structural-equals', left, right: lit(value) });
const kind = (x, type) => eq({ op: 'type', value: x }, type);
const choose = (when, then, otherwise) => ({ op: 'if', when, then, else: otherwise });
const obj = fields => ({ op: 'object', fields });
const all = (...terms) => terms.reduceRight((next, test) => choose(test, next, lit(false)), lit(true));
const has = key => ({ op: 'some', from: { op: 'object-entries', value: path('') }, as: 'item',
  where: eq(path('key', 'item'), key) });

function arrange(steps) {
  const answer = steps.find(s => s.name === 'answer').configuration;
  const name = path('project.name'), color = path('project.color');
  const valid = all(kind(name, 'string'), { op: 'matches', value: name, pattern: '^.{1,60}$' },
    { op: 'matches', value: name, pattern: '^.*\\S.*$' },
    { op: 'includes', in: lit(['gold','green','indigo','orchid']), value: color });
  const base = { contractId: lit('agent-occurrence.v1'), command: lit('arrange-agent-conversation'), conversationId: lit(null) };
  const create = choose(valid, obj({ ...base, status: lit('KEPT'), code: lit(null), project: obj({ name, color }) }),
    obj({ ...base, status: lit('REFUSED'), code: lit('AGENT_PROJECT_INVALID'), detail: lit(null) }));
  answer.expression = choose(choose(has('conversationId'), lit(false), kind(path('project'), 'object')), create, answer.expression);
}

const projects = `DECLARE @projects TABLE(projectId varchar(128) PRIMARY KEY, name nvarchar(60), color nvarchar(16));
INSERT @projects(projectId, name, color)
SELECT r.run_id, JSON_VALUE(c.output_json,'$.project.name'), JSON_VALUE(c.output_json,'$.project.color')
FROM evidence.run r JOIN evidence.run_completion c ON c.run_id=r.run_id
WHERE r.principal_id=@principal AND r.capability_id=N'arrange-agent-conversation'
  AND JSON_VALUE(c.output_json,'$.contractId')=N'agent-occurrence.v1'
  AND JSON_VALUE(c.output_json,'$.status')=N'KEPT'
  AND JSON_VALUE(c.output_json,'$.project.name') IS NOT NULL
  AND JSON_VALUE(c.output_json,'$.project.color') IN ('gold','green','indigo','orchid');`;

function replace(text, before, after) {
  if (text.split(before).length !== 2) throw Error('Review the current declaration before applying the project revision');
  return text.replace(before, () => after);
}
function list(steps) {
  const statement = steps.find(s => s.name === 'prepare').configuration.expression.fields.dispatchRequest.fields.statement;
  let sql = replace(statement.value, 'DECLARE @kept TABLE(', projects + '\nDECLARE @kept TABLE(');
  // An explicit move to null must override the project on the opening message.
  sql = replace(sql, 'placed.project AS project,',
    'CASE WHEN placed.moved=1 THEN placed.project ELSE opened.project END AS project,');
  sql = replace(sql, 'ELSE t.text END AS title', "ELSE t.text END AS title, JSON_VALUE(k.output_json,'$.project') AS project");
  sql = replace(sql, "JSON_VALUE(k.output_json, '$.changes.project') AS project",
    "1 AS moved, JSON_VALUE(k.output_json, '$.changes.project') AS project");
  sql = replace(sql, 'AS conversations\n    FOR JSON', `AS conversations,
    JSON_QUERY((SELECT projectId,name,color FROM @projects ORDER BY name,projectId FOR JSON PATH)) AS projects
    FOR JSON`);
  statement.value = sql;
  const result = steps.find(s => s.name === 'answer').configuration.expression.value;
  const prior = result.then;
  const rows = path('projects', 'page');
  // Preserve the existing empty-list wire answer and its activation fixture.
  result.then = choose(kind(rows, 'array'), choose({ op: 'greater-than', left: { op: 'length', value: rows }, right: lit(0) },
    obj({ ...prior.fields, projects: rows }), prior), prior);
}

function opening(steps, message) {
  const answer = steps.find(s => s.name === 'answer').configuration.expression;
  const result = message ? answer.value.value.else.else : answer.value.then.values[1];
  if (!result.fields?.conversationId || !result.fields?.text || result.fields.project)
    throw Error('Review the current opening occurrence before revising it');
  const project = path(message ? 'request.project' : 'project', 'root');
  const withProject = { op: 'merge', values: [result, choose(kind(project, 'string'), obj({ project }), lit({}))] };
  if (message) answer.value.value.else.else = withProject;
  else answer.value.then.values[1] = withProject;
}

function stream(steps) {
  const field = steps.find(s => s.name === 'prepare').configuration.expression.fields.dispatchRequest.fields.statement;
  if (createHash('sha256').update(field.value).digest('hex') !== 'd0bf1cba89b9f959e69ec90cb1ebb6ff3a7b22e023ad8d50cfed73912890864e')
    throw Error('Review changes to the published stream statement before replacing it');
  field.value = streamStatement;
}

export function projectSteps(id, current) {
  const steps = structuredClone(current);
  if (id === 'arrange-agent-conversation') arrange(steps);
  else if (id === 'list-agent-conversations') list(steps);
  else if (id === 'follow-agent-conversations') stream(steps);
  else if (id === 'send-agent-message' || id === 'read-code-into-circuit') opening(steps, id === 'send-agent-message');
  else throw Error('Unexpected project command');
  return steps;
}
