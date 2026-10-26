// Deployment selection only. Capability/profile interpretation stays in SDA.
export const kernelTargets = Object.freeze(['csharp', 'node', 'python']);
export const kernelPorts = Object.freeze({ csharp: 8799, node: 8798, python: 8797 });
export function targetRoute(pathname) {
  const match = /^\/targets\/([^/]+)(\/v1(?:\/.*)?)$/.exec(pathname);
  const target = match?.[1] ?? 'csharp';
  if (!kernelTargets.includes(target)) throw Object.assign(new Error('HOST_TARGET_NOT_CONFIGURED'), { target });
  return { target, pathname: match?.[2] ?? pathname, explicit: Boolean(match) };
}
export function targetEndpoints(value) {
  const endpoints = typeof value === 'string' ? JSON.parse(value) : value;
  if (!endpoints || kernelTargets.some(target => !endpoints[target])) throw new Error('HOST_TARGET_NOT_CONFIGURED');
  for (const [target, endpoint] of Object.entries(endpoints)) {
    if (!kernelTargets.includes(target) || !['http:', 'https:'].includes(new URL(endpoint).protocol)) throw new Error('HOST_TARGET_NOT_CONFIGURED');
  }
  return endpoints;
}
