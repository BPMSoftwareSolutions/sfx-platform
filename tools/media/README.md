# Circuit video tooling

1. Serve a target, e.g. `node tools/live-circuit/preview-estate.mjs --fixtures --port=8792`.
2. Record: set `SFX_BROWSER_TEST_MODULE` (playwright-core `index.mjs`) and `SFX_BROWSER_EXECUTABLE` (Chromium), then
   `node tools/media/record-circuit.mjs http://localhost:8792/ artifacts/media/estate.webm 10`.
3. Edit and export with filmcraft (`C:\labs\Repos\filmcraft-bin\...\filmcraft-cli.exe`, v0.8.0):
   `filmcraft-cli run tools\media\edit-circuit.jsonl` (state only lives within one `run`; set `WGPU_BACKEND=vulkan` if no GPU).

Output lands in `artifacts/media/` (gitignored).
