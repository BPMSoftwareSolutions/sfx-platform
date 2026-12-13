// Preloaded into both runs of a parity example. An uncaught failure ends the tool with exit code 1, as Node ends it,
// and is reported by its class, message and code alone: where the runtime threw it is the runtime's, not the tool's.
process.on('uncaughtException', error => {
  const code = error?.code ? ` (${error.code})` : '';
  process.stderr.write(`[uncaught] ${error?.name ?? 'Error'}: ${error?.message ?? String(error)}${code}\n`);
  process.exitCode = 1;
});

// Both runs of an example start at one instant, as two runs at one moment would: the wall clock reads it.
if (process.env.NODE_TOOL_INSTANT) {
  const instant = Number(process.env.NODE_TOOL_INSTANT), Real = Date;
  globalThis.Date = class extends Real {
    /** @param {any[]} given */
    constructor(...given) { if (given.length) super(...given); else super(instant); }
    static now() { return instant; }
  };
}
