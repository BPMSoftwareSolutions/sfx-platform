export function releaseVersion(pkg, value = process.env.SFX_DESKTOP_RELEASE_VERSION) {
  if (!value) return pkg.version;
  if (!/^\d+\.\d+\.\d+$/.test(value) || value.split('.').some(n => Number(n) > 65535)) throw new Error('INVALID_DESKTOP_RELEASE_VERSION');
  return value;
}
