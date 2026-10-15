// Both hosts use the same fixed reader adapter; packaged desktops load their
// packaged platform copy rather than depending on a source checkout.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { platformRoot } from './paths.mjs';
export function createEstateService(options) {
  // Keep the Electron require() entrypoint synchronous; resolve the packaged
  // platform module only when the first authorized reader request arrives.
  let service;
  return { async handle(...args) {
    service ??= import(pathToFileURL(path.join(platformRoot(), 'live-circuit/circuit/estate-reader-service.mjs')).href)
      .then(module => module.createEstateService(options));
    return (await service).handle(...args);
  } };
}
