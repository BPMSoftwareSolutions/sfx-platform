// PDFCraft owns the page tree, image streams, search layer, bookmarks and final serialization.
mod pages;
use craft_pdf::cos::{Dict, Document, ObjRef, Object, PdfString, SaveOptions, Stream, write_full};
use pages::Pages;
use std::{collections::BTreeMap, fmt::Write};
use wasm_bindgen::prelude::*;

fn dict(entries: &[(&str, Object)]) -> Dict {
    entries
        .iter()
        .map(|(k, v)| (k.as_bytes().to_vec(), v.clone()))
        .collect()
}
fn name(s: &str) -> Object {
    Object::name(s)
}
fn err(e: impl ToString) -> JsValue {
    JsValue::from_str(&e.to_string())
}

// The artwork carries the visible glyphs. A zero-ink Type 3 font maps measured
// text runs to Unicode, including characters outside the standard PDF encodings.
fn font(doc: &mut Document, chars: &[char]) -> ObjRef {
    let empty = doc.add(Stream::flate(Dict::new(), b"1000 0 d0"));
    let mut procs = Dict::new();
    let mut differences = vec![1.into()];
    let mut cmap = String::from(
        "/CIDInit /ProcSet findresource begin 12 dict begin begincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /SfxUnicode def /CMapType 2 def\n1 begincodespacerange <01> <FF> endcodespacerange\n",
    );
    writeln!(cmap, "{} beginbfchar", chars.len()).unwrap();
    for (i, c) in chars.iter().enumerate() {
        let key = format!("g{}", i + 1);
        differences.push(name(&key));
        procs.set(key.into_bytes(), empty);
        let code: String = c
            .encode_utf16(&mut [0; 2])
            .iter()
            .map(|v| format!("{v:04X}"))
            .collect();
        writeln!(cmap, "<{:02X}> <{code}>", i + 1).unwrap();
    }
    cmap.push_str("endbfchar endcmap CMapName currentdict /CMap defineresource pop end end");
    let map = doc.add(Stream::flate(Dict::new(), cmap.as_bytes()));
    doc.add(dict(&[
        ("Type", name("Font")),
        ("Subtype", name("Type3")),
        (
            "FontBBox",
            vec![0.into(), 0.into(), 1000.into(), 1000.into()].into(),
        ),
        (
            "FontMatrix",
            vec![
                0.001.into(),
                0.into(),
                0.into(),
                0.001.into(),
                0.into(),
                0.into(),
            ]
            .into(),
        ),
        ("CharProcs", procs.into()),
        ("Resources", Dict::new().into()),
        (
            "Encoding",
            dict(&[
                ("Type", name("Encoding")),
                ("Differences", differences.into()),
            ])
            .into(),
        ),
        ("FirstChar", 1.into()),
        ("LastChar", (chars.len() as i64).into()),
        ("Widths", vec![1000.into(); chars.len()].into()),
        ("ToUnicode", map.into()),
    ]))
}

type Line = (f64, f64, f64, f64, String);
fn text(doc: &mut Document, lines: Vec<Line>, height: f64, content: &mut String) -> Dict {
    let mut codes = BTreeMap::new();
    let mut chars = Vec::new();
    for (_, _, _, _, s) in &lines {
        for c in s.chars() {
            codes.entry(c).or_insert_with(|| {
                chars.push(c);
                chars.len() - 1
            });
        }
    }
    let mut fonts = Dict::new();
    for (i, chunk) in chars.chunks(100).enumerate() {
        fonts.set(format!("F{i}").into_bytes(), font(doc, chunk));
    }
    content.push_str("BT 3 Tr\n");
    for (x, y, w, h, s) in lines {
        if s.is_empty() || w <= 0. || h <= 0. {
            continue;
        }
        let advance = w / s.chars().count() as f64;
        write!(
            content,
            "{advance:.5} 0 0 {h:.4} {x:.4} {:.4} Tm ",
            height - y - h
        )
        .unwrap();
        let mut current = None;
        for c in s.chars() {
            let code = codes[&c];
            if current != Some(code / 100) {
                if current.is_some() {
                    content.push_str("> Tj ")
                }
                write!(content, "/F{} 1 Tf <", code / 100).unwrap();
                current = Some(code / 100);
            }
            write!(content, "{:02X}", code % 100 + 1).unwrap();
        }
        content.push_str("> Tj\n");
    }
    content.push_str("ET\n");
    fonts
}

#[wasm_bindgen]
pub struct Export {
    doc: Document,
    pages: Pages,
    bookmarks: Vec<(String, Object)>,
}

#[wasm_bindgen]
impl Export {
    #[wasm_bindgen(constructor)]
    pub fn new(title: &str) -> Result<Export, JsValue> {
        let mut doc = Document::new_empty();
        pages::set_title(&mut doc, title);
        let pages = Pages::of(&doc).map_err(err)?;
        Ok(Self {
            doc,
            pages,
            bookmarks: vec![],
        })
    }
    pub fn page(
        &mut self,
        width: f64,
        height: f64,
        pixels_w: u32,
        pixels_h: u32,
        rgb_deflate: Vec<u8>,
        lines: &str,
        bookmark: &str,
    ) -> Result<(), JsValue> {
        let image = self.doc.add(Stream {
            dict: dict(&[
                ("Type", name("XObject")),
                ("Subtype", name("Image")),
                ("Width", (pixels_w as i64).into()),
                ("Height", (pixels_h as i64).into()),
                ("ColorSpace", name("DeviceRGB")),
                ("BitsPerComponent", 8.into()),
                ("Filter", name("FlateDecode")),
            ]),
            raw: rgb_deflate.into(),
        });
        let mut content = format!("q {width} 0 0 {height} 0 0 cm /Sheet Do Q\n");
        let fonts = text(
            &mut self.doc,
            serde_json::from_str(lines).map_err(err)?,
            height,
            &mut content,
        );
        let resources = dict(&[
            ("XObject", dict(&[("Sheet", image.into())]).into()),
            ("Font", fonts.into()),
        ]);
        self.pages.add(
            &mut self.doc,
            width,
            height,
            resources,
            Some(content.into_bytes()),
        );
        if !bookmark.is_empty() {
            self.bookmarks.push((
                bookmark.into(),
                self.pages.last().ok_or_else(|| err("PDF_PAGE_MISSING"))?,
            ))
        }
        Ok(())
    }
    pub fn finish(mut self) -> Result<Vec<u8>, JsValue> {
        self.pages.finish(&mut self.doc).map_err(err)?;
        let doc = &mut self.doc;
        if !self.bookmarks.is_empty() {
            let tree = doc.add(Dict::new());
            let ids: Vec<_> = self
                .bookmarks
                .iter()
                .map(|_| doc.add(Dict::new()))
                .collect();
            for (i, (title, page)) in self.bookmarks.into_iter().enumerate() {
                let mut item = dict(&[
                    ("Title", PdfString::text(&title).into()),
                    ("Parent", tree.into()),
                    ("Dest", vec![page, name("Fit")].into()),
                ]);
                if i > 0 {
                    item.set(b"Prev".to_vec(), ids[i - 1])
                }
                if i + 1 < ids.len() {
                    item.set(b"Next".to_vec(), ids[i + 1])
                }
                doc.set(ids[i], item);
            }
            doc.set(
                tree,
                dict(&[
                    ("Type", name("Outlines")),
                    ("Count", (ids.len() as i64).into()),
                    ("First", ids[0].into()),
                    ("Last", ids[ids.len() - 1].into()),
                ]),
            );
            doc.update_dict(doc.root().ok_or_else(|| err("PDF_ROOT_MISSING"))?, |d| {
                d.set(b"Outlines".to_vec(), tree);
            })
            .map_err(err)?;
        }
        // Keep the catalogue and metadata directly inspectable in downloaded files.
        write_full(
            doc,
            &SaveOptions {
                object_streams: false,
                ..Default::default()
            },
        )
        .map_err(err)
    }
}
