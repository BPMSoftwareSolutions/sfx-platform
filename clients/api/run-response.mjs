import { createHash } from 'node:crypto';
import { brotliDecompressSync } from 'node:zlib';
import { Readable } from 'node:stream';
import { createInterface } from 'node:readline';

const identity = event => /^urn:(?:sda|sfx)-api:run-event:([a-zA-Z0-9-]+):(\d+)$/.exec(event.eventId ?? '');
function belongsTo(event, runId) {
  const match = identity(event);
  return Number.isSafeInteger(event.cursor) && event.cursor > 0 && match?.[1] === runId &&
    match[2] === String(event.cursor) && (!event.runId || event.runId === runId);
}

export async function followDeclaredRun(response, runId, onEvent) {
  if (!response.headers.get('content-type')?.startsWith('text/event-stream')) throw new Error('RUN_STREAM_REQUIRED');
  const stream = Readable.fromWeb(response.body);
  let kind = '', data = [], cursor = 0;
  try {
    for await (const line of createInterface({ input: stream, crlfDelay: Infinity })) {
      if (line.startsWith('event:')) kind = line.slice(6).trim();
      else if (line.startsWith('data:')) data.push(line.slice(5).trimStart());
      else if (!line && data.length) {
        const value = JSON.parse(data.join('\n'));
        if (kind === 'session-ended') throw Object.assign(new Error('SESSION_EXPIRED: Sign in again to resume this run.'), { code: 'SESSION_EXPIRED' });
        if (kind === 'end') {
          if (value.runId !== runId || value.cursor !== cursor) throw new Error('RUN_STREAM_IDENTITY');
          return value;
        }
        if (!belongsTo(value, runId) || value.cursor !== ++cursor) throw new Error('EVIDENCE_EVENT_IDENTITY');
        onEvent(value);
        kind = ''; data = [];
      }
    }
    throw new Error('RUN_STREAM_INTERRUPTED');
  } finally { stream.destroy(); }
}

// The estate stores the original event envelopes. Validate before projecting a
// cursor page, retaining the producer's identities and testimony unchanged.
export function decodeChunks(chunks, runId) {
  let through = 0;
  const events = [];
  for (const chunk of chunks) {
    const compressed = Buffer.from(chunk.content, 'base64');
    if (createHash('sha256').update(compressed).digest('hex') !== chunk.sha256)
      throw new Error('EVIDENCE_DIGEST_MISMATCH');
    const batch = JSON.parse(brotliDecompressSync(compressed, { maxOutputLength: 8 * 1024 * 1024 }).toString('utf8'));
    if (!Array.isArray(batch) || batch.length !== chunk.recordCount || batch[0]?.cursor !== chunk.firstCursor ||
        batch.at(-1)?.cursor !== chunk.lastCursor || chunk.firstCursor !== through + 1)
      throw new Error('EVIDENCE_CURSOR_GAP');
    for (const event of batch) {
      if (event.cursor !== ++through || !belongsTo(event, runId)) throw new Error('EVIDENCE_EVENT_IDENTITY');
      events.push(event);
    }
  }
  return events;
}

export function declaredRunBody(url, body) {
  const match = /^\/sfx\/v1\/runs\/([a-zA-Z0-9-]+)(?:\/(events|output))?$/.exec(url.pathname);
  if (!match) return body;
  const [, runId, view] = match;
  if (body.status !== 'READ' || body.runId !== runId) throw new Error('RUN_RESPONSE_IDENTITY');
  if (view === 'output') return body.output;
  if (!view) {
    // Registration is readable before completion writes the run document.
    // The store confirms this admission but has no state or output to report yet.
    if (body.run === null) return { runId };
    if (body.run?.runId !== runId) throw new Error('RUN_RESPONSE_IDENTITY');
    return body.run;
  }
  if (!Array.isArray(body.chunks)) throw new Error('EVIDENCE_CHUNKS_REQUIRED');
  // The retained trace read omits the final cursor before its first chunk.
  // Require an explicit zero count. A missing cursor on any data is a gap.
  if (body.chunkCount !== undefined && body.chunkCount !== body.chunks.length) throw new Error('EVIDENCE_CURSOR_GAP');
  const latestCursor = body.chunkCount === 0 && !Object.hasOwn(body, 'lastCursor') ? 0 : body.lastCursor;
  const events = decodeChunks(body.chunks, runId);
  if (latestCursor !== (events.at(-1)?.cursor ?? 0)) throw new Error('EVIDENCE_CURSOR_GAP');
  const after = Number(url.searchParams.get('after') ?? 0);
  const limit = url.searchParams.has('limit') ? Number(url.searchParams.get('limit')) : undefined;
  if (!Number.isSafeInteger(after) || after < 0 || limit !== undefined && (!Number.isSafeInteger(limit) || limit < 1 || limit > 500))
    throw new Error('EVIDENCE_CURSOR_INVALID');
  const page = events.slice(after, limit === undefined ? undefined : after + limit);
  const nextCursor = page.at(-1)?.cursor ?? after;
  return { runId, events: page, nextCursor, latestCursor, hasMore: nextCursor < latestCursor };
}
