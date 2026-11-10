// The invariant scaffold (sql-procedure-capability-scaffold.v1): the scenario and binding altitudes every proven SQL
// capability has. One root terminal scenario whose four operations open the vault, the estate credential and the
// vault reference, then run one statement that executes the mechanic procedure. These are data, not variation.
export const SCAFFOLD_ID = 'sql-procedure-capability-scaffold.v1';
export const PLATFORM_NAMESPACE = 'sidefx:platform-capabilities';
export const CAPABILITY_NAMESPACE = 'sidefx:capabilities';

const dependency = id => `"dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"${id}"}`;

/** The four ports in order, with the config text the DSL binds; the statement runs the named procedure. */
export function scaffoldPorts(procedureName) {
  const statement = 'SET ARITHABORT ON;\\nDECLARE @estate_model_pk bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);\\nEXEC '
    + (procedureName ?? 'analysis.unnamed') + ' @input=@input,@estate_model_pk=@estate_model_pk;';
  return [
    {suffix: 'vault', portSuffix: 'vault', platformId: 'sfx-vault-host-read-port.v1',
      config: `{"providerId":"sfx-vault-file-host",${dependency('sfx-vault-file')}}`},
    {suffix: 'credential', portSuffix: 'credential', platformId: 'sfx-estate-credential-port.v1',
      config: `{"providerId":"sfx-estate-database-credential",${dependency('sfx-estate-database')}}`},
    {suffix: 'open', portSuffix: 'open', platformId: 'sfx-vault-reference-open-port.v1',
      config: `{"providerId":"sfx-vault-secret-service-reference",${dependency('sfx-vault-secret-service')}}`},
    {suffix: 'compute', portSuffix: 'port', platformId: 'sfx-estate-run-statement-port.v1',
      config: `{"providerId":"sfx-estate-database-run-statement",${dependency('sfx-estate-database')},"statement":"${statement}","resultColumn":"value","commandTimeout":120}`},
  ];
}

/** The scenario altitude: the feature's given/when/then, the variants line and one operation per port. */
export function scenarioText(capabilityId, featureScenario, variantsLine, ports) {
  return `cli display outcome as json\nscenario ${capabilityId} root terminal\n${featureScenario}`
    + (variantsLine === null ? '' : '\n' + variantsLine)
    + ports.map(p => `\noperation ${capabilityId}.${p.suffix} kind invoke-port port ${capabilityId}-${p.portSuffix}`).join('');
}

/** The binding altitude: one platform bind per port. */
export function bindingText(capabilityId, ports) {
  return ports.map(p => `platform bind ${capabilityId}-${p.portSuffix}\nplatform: ${p.platformId}\nconfig: ${p.config}`).join('\n');
}
