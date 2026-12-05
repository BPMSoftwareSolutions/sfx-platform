// PDFCraft v0.23.2 crates/create/src/lib.rs, page tree and metadata. MIT, see LICENSE-PDFCraft.
use craft_pdf::cos::{Dict, Document, ObjRef, Object, PdfString, Stream};
pub struct Pages {
    tree: ObjRef,
    kids: Vec<Object>,
}

impl Pages {
    /// The page tree of `doc`, with the pages it has.
    pub fn of(doc: &Document) -> Result<Self, String> {
        // `Document::new_empty` always has a page tree.
        let tree = doc
            .root()
            .and_then(|r| doc.get(r).as_dict().and_then(|d| d.reference(b"Pages")))
            .ok_or_else(|| "the new document has no page tree".to_string())?;
        let kids = doc
            .get(tree)
            .as_dict()
            .and_then(|d| d.get(b"Kids"))
            .and_then(|k| k.as_array().cloned())
            .unwrap_or_default();
        Ok(Self { tree, kids })
    }

    pub fn last(&self) -> Option<Object> {
        self.kids.last().cloned()
    }

    pub fn add(
        &mut self,
        doc: &mut Document,
        w: f64,
        h: f64,
        resources: Dict,
        content: Option<Vec<u8>>,
    ) {
        let mut page = Dict::new();
        page.set(b"Type".to_vec(), Object::name("Page"));
        page.set(b"Parent".to_vec(), Object::Ref(self.tree));
        page.set(
            b"MediaBox".to_vec(),
            Object::Array(vec![0.into(), 0.into(), Object::Real(w), Object::Real(h)]),
        );
        page.set(b"Resources".to_vec(), Object::Dict(resources));
        if let Some(c) = content {
            let s = doc.add(Object::Stream(Stream::flate(Dict::new(), &c)));
            page.set(b"Contents".to_vec(), Object::Ref(s));
        }
        self.kids.push(Object::Ref(doc.add(page)));
    }

    /// Writes the pages added into the tree.
    pub fn finish(self, doc: &mut Document) -> Result<(), String> {
        let count = i64::try_from(self.kids.len()).map_err(|_| "too many pages".to_string())?;
        doc.update_dict(self.tree, |d| {
            d.set(b"Count".to_vec(), Object::Int(count));
            d.set(b"Kids".to_vec(), Object::Array(self.kids));
        })
        .map_err(|e| e.to_string())
    }
}

pub fn set_title(doc: &mut Document, title: &str) {
    let mut info = Dict::new();
    info.set(b"Title".to_vec(), PdfString::text(title));
    info.set(b"Producer".to_vec(), PdfString::text("PdfCraft"));
    let r = doc.add(info);
    doc.trailer_mut().set(b"Info".to_vec(), Object::Ref(r));
}
