# Retain harmless originals through the installed artifact writer. No database
# connection or local input/receipt captures. Stable addresses make reruns safe.
$ErrorActionPreference = 'Stop'
$collectionId = 'e55ad4df-2013-4c23-bfca-a05eb1f63617'
$fontData = @'
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from io import BytesIO
import base64
fb=FontBuilder(1000,isTTF=True);fb.setupGlyphOrder(['.notdef','space','A']);fb.setupCharacterMap({32:'space',65:'A'})
glyphs={}
for name in ['.notdef','space','A']:
 p=TTGlyphPen(None)
 if name=='A':
  p.moveTo((40,0));p.lineTo((270,700));p.lineTo((500,0));p.lineTo((390,0));p.lineTo((270,420));p.lineTo((150,0));p.closePath()
 glyphs[name]=p.glyph()
fb.setupGlyf(glyphs);fb.setupHorizontalMetrics({n:(540,0)for n in glyphs});fb.setupHorizontalHeader(ascent=800,descent=-200)
fb.setupNameTable({'familyName':'OV3 Qualification','styleName':'Regular','uniqueFontIdentifier':'OV3-Qualification-1','fullName':'OV3 Qualification Regular','psName':'OV3Qualification-Regular'})
fb.setupOS2(sTypoAscender=800,sTypoDescender=-200,usWinAscent=800,usWinDescent=200);fb.setupPost()
fb.font['head'].created=fb.font['head'].modified=3786912000;fb.font.recalcTimestamp=False;fb.font.flavor='woff'
b=BytesIO();fb.font.save(b);print(base64.b64encode(b.getvalue()).decode())
'@ | python -
if ($LASTEXITCODE) { throw 'Qualification font construction failed.' }
$items = @(
 @{name='fonts/qualification.woff';mediaType='font/woff';contentBase64=$fontData.Trim()},
 @{name='styles/type.css';mediaType='text/css';text='@font-face{font-family:OV3Qualification;src:url("../fonts/qualification.woff") format("woff");font-display:block}.glyph{font-family:OV3Qualification;font-size:48px}'},
 @{name='styles/article.css';mediaType='text/css';text='@import "type.css";body{margin:0;padding:40px 24px;background:#f4f8fb;color:#123456;font:18px/1.6 system-ui}main{max-width:760px;margin:auto}h1{line-height:1.2}img{width:100%;max-width:500px;border-radius:16px}.glyph{color:#128e9b}a{color:#146d82}'},
 @{name='images/overview.svg';mediaType='image/svg+xml';text='<svg xmlns="http://www.w3.org/2000/svg" width="500" height="160" viewBox="0 0 500 160"><rect width="500" height="160" rx="16" fill="#123456"/><path d="M70 115 L115 40 L160 115 Z" fill="#72d7ee"/><text x="190" y="88" font-family="sans-serif" font-size="26" fill="white">Review your page</text></svg>'},
 @{name='private.html';mediaType='text/html';text='<!doctype html><title>Private sibling</title><h1>This sibling stays private</h1>'},
 @{name='asset article.html';mediaType='text/html';text='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>OV3 Asset Delivery</title><link rel="stylesheet" href="styles/article.css"><main><h1>OV3 Asset Delivery</h1><p>Original HTML with a verified stylesheet, imported CSS, font and image.</p><img src="images/overview.svg" alt="Review your page"><p class="glyph" aria-label="Font sample">AAA</p><p><a href="private.html">Private sibling</a></p></main><script>window.assetScriptRan=true</script></html>'},
 @{name='conversion-qualification.md';mediaType='text/markdown';text="# OV3 Conversion Delivery`n`nA retained Markdown page converted through the operational converter.`n`n## Review privately`n`nRead the exact original before choosing to publish it."}
)
foreach ($item in $items) {
 $hash = [Security.Cryptography.MD5]::HashData([Text.Encoding]::UTF8.GetBytes($collectionId + '/' + $item.name))
 $artifactId = [guid]::new($hash).ToString()
 $artifact = @{artifactId=$artifactId;ownerPrincipalId='565de6d4-ebcd-408b-9359-04d21dc62183';scope='principal';artifactKind='content-delivery-qualification';collectionId=$collectionId;collectionKey=$item.name;capabilityId='apply-declared-change'}
 foreach ($key in $item.Keys) { $artifact[$key]=$item[$key] }
 $payload = @{contractId='declared-change.v1';changeKind='artifact-change';payload=@{contractId='artifact-change.v1';artifact=$artifact;verificationCapabilityId='read-harness-authoring-state';preflight=@{input=@{changeKind='artifact-change';includeDefinitions=$true};expected=@{disposition='terminated'}};route=@{resolvedDisposition='terminated'}}} | ConvertTo-Json -Depth 12 -Compress
 $outputJson = $payload | sfx-api capability observe apply-declared-change --input - --input-type json --json --auth user
 if ($LASTEXITCODE -ne 0) { throw ('Artifact write failed: ' + $item.name) }
 $receipt = $outputJson | ConvertFrom-Json
 if ($receipt.disposition -ne 'COMMITTED') { throw ('Artifact write not committed: ' + $item.name) }
 Write-Output ($receipt.result | ConvertTo-Json -Depth 8 -Compress)
}
