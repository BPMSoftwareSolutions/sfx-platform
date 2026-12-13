// Preloaded into both runs of a parity example. An uncaught failure ends the tool with exit code 1, as Node ends it,
// and is reported by its class, message and code alone: where the runtime threw it is the runtime's, not the tool's.
process.on('uncaughtException', error => {
  const code = error?.code ? ` (${error.code})` : '';
  process.stderr.write(`[uncaught] ${error?.name ?? 'Error'}: ${error?.message ?? String(error)}${code}\n`);
  process.exitCode = 1;
});
