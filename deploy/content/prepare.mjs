import { copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export async function prepare(destination) {
  await mkdir(path.dirname(destination), { recursive: true }); await mkdir(destination);
  for (const name of ['deploy/content/gateway.mjs', 'clients/api/content.mjs']) {
    const output = path.join(destination, name); await mkdir(path.dirname(output), { recursive: true });
    await copyFile(new URL('../../' + name, import.meta.url), output);
  }
  await copyFile(new URL('./Dockerfile', import.meta.url), path.join(destination, 'Dockerfile'));
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (!process.argv[2]) throw new Error('Expected a fresh image context directory');
  await prepare(path.resolve(process.argv[2]));
}
