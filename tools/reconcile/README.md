# Reconcile retained Git snapshots

Run `node tools/reconcile/reconcile.mjs --help` for the CLI. The
[receipt contract and usage](../../docs/sla/git-comparison-receipt.md) define inputs, exact-state
comparison, scope binding, output handling and the distinction from estate admission.

This collector reads existing commits only. Preserve dirty work separately before using it;
it does not stage, snapshot, reset, merge, publish or remove anything from a working tree.
