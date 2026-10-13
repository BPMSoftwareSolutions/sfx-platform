const implemented = {
  'workspace.connect.profiles': ['partial', 'Select an HTTPS endpoint for this desktop session. Multiple saved workspace profiles are pending.'],
  'workspace.connect.signin': ['partial', 'Existing /auth/v1/login with native session storage. Browser authorization is not provided by the current identity contract.'],
  'workspace.account.session': ['available', 'Existing session metadata and /auth/v1/session verification.'],
  'workspace.account.signin': ['available', 'Existing identity login through a fixed native adapter.'],
  'workspace.account.signout': ['available', 'Existing revocation and local removal, including explicit unconfirmed revocation.'],
  'workspace.account.secureStore': ['partial', 'Windows DPAPI; Linux Electron safeStorage adapter rejects basic_text. Linux qualification pending.'],
  'navigation.shell.search': ['partial', 'Local workspace action search and existing Explorer capability search. Semantic object search is pending.'],
  'navigation.shell.tree': ['partial', 'Existing capability navigation over /api/circuit/v1. Immutable semantic workspace is pending.'],
  'navigation.shell.selection': ['partial', 'Existing Explorer selection retained while desktop tabs change. Cross-service semantic selection is pending.'],
  'navigation.circuit.read': ['partial', 'Current scenario reader and canonical renderer. Hosted semantic snapshots are pending.'],
  'navigation.circuit.inspect': ['partial', 'Existing declaration and evidence inspectors. Hosted semantic object links are pending.'],
  'navigation.circuit.view': ['available', 'Existing Linear/Paged, Combined/Separate, fit, selection and focus controls.'],
  'navigation.circuit.telemetry': ['available', 'Existing owning-run observation, nested descendants and retained replay.'],
  'execution.history.runs': ['available', 'Existing circuit run list.'],
  'execution.history.open': ['available', 'Existing retained run loading.'],
  'execution.monitor.start': ['available', 'POST /api/circuit/v1/runs through the existing user session.'],
  'execution.monitor.follow': ['available', 'Existing run event and graph transport; nested evidence stays on the scenario page.'],
  'execution.monitor.replay': ['available', 'Existing replay clock with invocation identity preservation.'],
  'execution.monitor.gap': ['available', 'Existing missing graph, scene, testimony and outcome states.'],
  'execution.invocation.identity': ['partial', 'Existing owning-run and child invocation disclosure. Expanded semantic invocation service is pending.'],
  'execution.invocation.metrics': ['partial', 'Only existing captured run telemetry; no invented token counts or vendor model version.'],
  'execution.invocation.content': ['partial', 'Existing captured evidence; expanded prompt and response profiles remain service gaps.'],
  'providers.new.configure': ['local draft', 'Generic fields from imported or example provider-configuration-contract, without a provider-kind switch.'],
  'authoring.circuit.edit': ['local draft', 'Input/Event/Outcome and ordered operations with provider references.'],
  'authoring.circuit.scaffold': ['local draft', 'Explicit synthetic fixture plan for each operation.'],
  'simulation.scaffold.generate': ['local draft', 'Local plan generation only; no simulation execution.'],
  'simulation.scaffold.preview': ['local draft', 'Editable synthetic response and expected-outcome placeholders.'],
  'simulation.fixtures.edit': ['local draft', 'Edit scaffold fixture responses locally and export them.']
};
for (const s of ['generic', 'api', 'database', 'model', 'region', 'cloudNative']) {
  implemented[`providers.${s}.contract`] = ['local draft', 'Generic imported/example configuration contract; hosted contract resolution pending.'];
  implemented[`providers.${s}.edit`] = ['local draft', 'Typed local configuration fields only. No estate mutation.'];
  implemented[`providers.${s}.validate`] = ['local draft', 'Required fields and scalar types only. Reference, authority and live checks pending.'];
}
export function serviceMap(catalog) {
  return catalog.screens.map(screen => ({ id: screen.id, name: screen.name,
    interactions: screen.requirements.map(r => {
      const found = r.desktopBinding ? [r.desktopBinding.status,r.desktopBinding.implementation] : implemented[`${screen.id}.${r.id}`];
      return { ...r, status: found?.[0] || 'unavailable', implementation: found?.[1] || 'Proposed service or native contract; not implemented in this milestone.',
        proposedEndpointIds: r.endpointIds.filter(id=>!id.startsWith('projects.')), implementedFacadeEndpoint: null,
        implementedDesktopEndpoints: r.endpointIds.filter(id=>id.startsWith('projects.')).map(id=>catalog.endpoints.find(e=>e.id===id)?.path) };
    }) }));
}
