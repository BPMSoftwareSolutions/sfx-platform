# PDFCraft in Live experience

Both clients lazy-load the checked-in WebAssembly distribution from
`live-circuit/circuit/assets`. The app measures the final drawing, lays out the
appendices and supplies each page as compressed RGB artwork and positioned
Unicode text. The Rust binding assembles pages, bookmarks and searchable text
and writes the PDF in memory.

`src/pages.rs` adapts the page tree and document metadata from
[PDFCraft 0.23.2](https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/crates/create/src/lib.rs).
The writer uses the same pinned `craft-pdf::cos` implementation that PDFCraft
re-exports. The binding only builds the parts needed for export. The upstream
MIT notice is in LICENSE-PDFCraft and the build collects dependency notices
alongside the distributed module.

## Rebuild

Use Rust 1.100.1, Python 3.10 or newer and the matching wasm-bindgen CLI.

```sh
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.129 --locked
python3 tools/pdfcraft/build.py
```

Keep the generated JavaScript, WebAssembly and notices together. The frontend
and desktop packaging scripts copy them from the shared asset registry.
Run `npm run verify:experience` in `desktop/` for the sandboxed desktop download
and playback checks. With Chrome installed, run
`node desktop/test/experience-pdf-browser.mjs` from the repository root to
check a missing module, retry and download in the browser. To inspect a retained
run offline, use the export command in the capability experience guide.
