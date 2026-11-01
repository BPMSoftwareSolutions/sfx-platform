// Put the resource identity in one path segment and forward the remaining selectors.
export function workspaceUrl(template, input) {
  const params = new URLSearchParams(input);
  const path = template.replace(/\{(\w+)\}/g, (_, name) => {
    const value = params.get(name);
    if (!value) throw new Error('WORKSPACE_RESOURCE_ID_REQUIRED: ' + name);
    params.delete(name);
    return encodeURIComponent(value);
  });
  return path + (params.size ? '?' + params : '');
}
