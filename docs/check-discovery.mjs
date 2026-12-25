// Run with Node and Git from any harness. Read staged blobs, never a private working copy.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { posix as path } from 'node:path'
import { fileURLToPath } from 'node:url'

const cwd = fileURLToPath(new URL('../', import.meta.url))
const git = (args, input) => execFileSync('git', args, { cwd, input, maxBuffer: 64 * 1024 * 1024 })
const files = new Set(git(['ls-files', '-z']).toString().split('\0').filter(Boolean))
const index = 'docs/README.md'
const entryPoints = new Set(['README.md', 'AGENTS.md', index, 'docs/features.md', 'docs/evidence/README.md'])
// Retained reports can cite retired paths. Require intact links in the indexes and new pages
// and catch a deletion that would strand a reference anywhere in the checkout.
const changedPaths = filter => git(['diff', '--cached', '--no-renames', '--name-only', '-z',
  '--diff-filter=' + filter]).toString().split('\0').filter(Boolean)
const mustResolve = new Set([...entryPoints, ...changedPaths('A')])
const deleted = new Set(changedPaths('D'))
const folders = new Set()
for (const file of files) {
  for (let dir = path.dirname(file); dir !== '.'; dir = path.dirname(dir)) folders.add(dir + '/')
}
const markdown = /\.(?:md|mdx|markdown)$/i
const manifest = /^docs\/(?:.*\/)?SHA256SUMS\.txt$/
const pages = [...files].filter(file => markdown.test(file) || manifest.test(file) ||
  /\.(?:adoc|rst|pdf|docx|pptx|feature)$/i.test(file) || /^docs\/.*\.html?$/i.test(file))
const problems = []

// A single batch also works on large repositories with long Windows paths.
function readStaged(names) {
  const blobs = new Map()
  if (!names.length) return blobs
  const bytes = git(['cat-file', '--batch'], names.map(name => ':' + name + '\n').join(''))
  let offset = 0
  for (const name of names) {
    const end = bytes.indexOf(10, offset)
    const header = bytes.toString('utf8', offset, end).match(/^[a-f0-9]+ blob (\d+)$/)
    if (!header) throw new Error('Missing staged file ' + name)
    offset = end + 1 + Number(header[1])
    blobs.set(name, bytes.subarray(end + 1, offset))
    offset++ // trailing newline from git cat-file
  }
  return blobs
}

const sources = readStaged(pages.filter(file => markdown.test(file) || manifest.test(file)))
const links = new Map()
for (const [file, bytes] of sources) {
  if (!markdown.test(file)) continue
  const targets = new Set()
  const text = bytes.toString().replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^ *(\x60{3,}|~{3,})[^\n]*\n[\s\S]*?^ *\1 *\r?$/gm, '')
  for (const [, href] of text.matchAll(/\]\(([^()#?\s]+)(?:[?#][^)]*)?\)/g)) {
    if (/^(?:file:|[a-z]:[\\/]|\/)/i.test(href) && mustResolve.has(file)) {
      problems.push(file + ' needs a repository-relative link for ' + href)
    }
    if (/^(?:[a-z]+:|\/)/i.test(href)) continue
    const target = path.join(path.dirname(file), decodeURIComponent(href))
    const dir = target.endsWith('/') ? target : target + '/'
    if (files.has(target)) targets.add(target)
    else if (folders.has(dir)) {
      targets.add(dir)
      if (files.has(dir + 'README.md')) targets.add(dir + 'README.md')
    } else if (mustResolve.has(file) || deleted.has(target)) {
      problems.push(file + ' has a missing link to ' + href)
    }
  }
  if (file === 'CLAUDE.md' && /^@AGENTS\.md\s*$/m.test(text)) targets.add('AGENTS.md')
  links.set(file, targets)
}

for (const file of ['README.md', 'AGENTS.md', 'docs/implementation-skills/contract-driven/README.md']) {
  if (!links.get(file)?.has(index)) problems.push(file + ' must link to ' + index)
}
for (const file of ['CLAUDE.md', '.github/copilot-instructions.md']) {
  if (!links.get(file)?.has('AGENTS.md')) problems.push(file + ' must delegate to AGENTS.md')
}
const reachable = new Set([index])
for (const file of reachable) {
  for (const target of links.get(file) ?? []) reachable.add(target)
}
for (const page of pages) {
  if (!reachable.has(page)) problems.push('No path from ' + index + ' to ' + page)
}

// Only supporting material can be indexed by folder. A link to docs/ itself proves nothing.
const collections = [...reachable].filter(name => /^docs\/.+\/$/.test(name))
const supporting = [...files].filter(file => file.startsWith('docs/') &&
  !pages.includes(file) && !path.basename(file).startsWith('.'))
for (const file of supporting) {
  if (!reachable.has(file) && !collections.some(dir => file.startsWith(dir))) {
    problems.push('No evidence file or collection link for ' + file)
  }
}

const checksums = new Map()
for (const file of pages.filter(name => manifest.test(name))) {
  for (const line of sources.get(file).toString().trimEnd().split(/\r?\n/)) {
    const match = line.match(/^([a-f0-9]{64})  (.+)$/)
    if (!match) throw new Error('Invalid SHA-256 entry in ' + file)
    const target = path.join(path.dirname(file), match[2])
    if (!files.has(target) || !reachable.has(target)) problems.push('Missing or unlinked evidence ' + target)
    else if (checksums.has(target)) problems.push('Repeated checksum for ' + target)
    else checksums.set(target, match[1])
  }
}
for (const [file, bytes] of readStaged([...checksums.keys()])) {
  if (createHash('sha256').update(bytes).digest('hex') !== checksums.get(file)) problems.push('Checksum mismatch for ' + file)
}

if (problems.length) {
  console.error(problems.join('\n'))
  process.exitCode = 1
} else {
  const features = pages.filter(file => file.endsWith('.feature')).length
  console.log('Reachable from ' + index + ' — ' + pages.length + ' documents including ' + features +
    ' features, plus ' + supporting.length + ' supporting files. Verified ' + checksums.size + ' evidence checksums.')
}
