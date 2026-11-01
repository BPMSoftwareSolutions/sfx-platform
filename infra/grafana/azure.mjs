import { readFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

export const azure = JSON.parse(readFileSync(new URL('../azure.json', import.meta.url)));
export const config = { keyVault: 'aiengine-kv-20260406', origin: 'https://sidefx-web-staging.azurewebsites.net' };
const execute = promisify(execFile);
export async function az(args) {
  const windows = process.platform === 'win32';
  const command = windows ? (process.env.SFX_AZURE_CLI_PYTHON || 'C:/Program Files/Microsoft SDKs/Azure/CLI2/python.exe') : 'az';
  try {
    const { stdout } = await execute(command, [...(windows ? ['-IBm', 'azure.cli'] : []), ...args, '--only-show-errors', '--output', 'json'], { windowsHide: true });
    return stdout.trim() ? JSON.parse(stdout) : null;
  } catch (error) {
    throw new Error('Azure CLI ' + args.slice(0, 2).join(' ') + ' failed (exit ' + error.code + ')');
  }
}
