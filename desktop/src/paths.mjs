import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const desktopRoot = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
export function platformRoot() {
  return process.resourcesPath && process.versions.electron && !process.defaultApp
    ? path.join(process.resourcesPath, 'platform') : path.resolve(desktopRoot, '..');
}
