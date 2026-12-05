import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

// Only the local process configuration selects the executable. No report text or
// destination path goes on its command line. The private working copy is disposable.
export async function finishPdf(bytes, title) {
  const cwd = await mkdtemp(join(await realpath(tmpdir()), 'sfx-pdf-'));
  const cli = process.env.PDFCRAFT_CLI || 'pdfcraft-cli';
  const run = (...args) => {
    const wsl = process.env.PDFCRAFT_WSL;
    return promisify(execFile)(wsl ? 'wsl.exe' : cli,
      wsl ? ['-d', wsl, '--cd', cwd, '--', cli, ...args] : args,
      { cwd: wsl ? undefined : cwd, windowsHide: true, timeout: 120000 });
  };
  try {
    await writeFile(join(cwd, 'sheets.pdf'), bytes, { mode: 0o600 });
    await run('edit', 'sheets.pdf', '--title', title, '--full', '--out', 'experience.pdf');
    const info = JSON.parse((await run('info', 'experience.pdf')).stdout);
    if (!(info.pages > 0) || info.repairs?.length) throw Error('PDF_VALIDATION_FAILED');
    return await readFile(join(cwd, 'experience.pdf'));
  } finally {
    await rm(cwd, { recursive: true, force: true, maxRetries: 6 });
  }
}
