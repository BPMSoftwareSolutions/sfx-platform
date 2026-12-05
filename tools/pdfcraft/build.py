"""Rebuild the shared, pinned PDFCraft browser distribution."""
import json
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parent
assets = root.parents[1] / 'live-circuit/circuit/assets'
target = 'wasm32-unknown-unknown'


def run(*args):
    return subprocess.check_output(args, cwd=root, text=True)


meta = json.loads(run('cargo', 'metadata', '--locked', '--format-version', '1'))
version = next(p['version'] for p in meta['packages'] if p['name'] == 'wasm-bindgen')
if run('wasm-bindgen', '--version').strip() != 'wasm-bindgen ' + version:
    raise SystemExit('Install wasm-bindgen-cli ' + version)
run('cargo', 'build', '--locked', '--release', '--target', target)
module = Path(meta['target_directory']) / target / 'release/sfx_pdfcraft.wasm'
run('wasm-bindgen', str(module), '--target', 'web', '--no-typescript',
    '--out-dir', str(assets), '--out-name', 'pdfcraft')

notices = [(root / 'LICENSE-PDFCraft').read_text(encoding='utf8')]
licenses = {}
for package in meta['packages']:
    if not package['source']:
        continue
    folder = Path(package['manifest_path']).parent
    candidates = [folder / name for name in ('LICENSE-MIT', 'LICENSE-MIT.md', 'LICENSE', 'LICENSE.txt')]
    candidates.append(folder.parent.parent / 'LICENSE-MIT')
    files = [next(f for f in candidates if f.exists()), *folder.glob('LICENSE-UNICODE')]
    for file in files:
        body = '\n'.join(line.rstrip() for line in file.read_text(encoding='utf8').strip().splitlines())
        licenses.setdefault(body, []).append(package['name'] + ' ' + package['version'])
for body, names in licenses.items():
    notices.append(', '.join(names) + '\n\n' + body)
(assets / 'pdfcraft-licenses.txt').write_text('\n\n'.join(notices) + '\n', encoding='utf8', newline='\n')
