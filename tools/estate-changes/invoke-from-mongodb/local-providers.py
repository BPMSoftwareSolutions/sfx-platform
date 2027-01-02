"""Answers a port the way the runtime kernel does: by running the program its provider's binding declares.

One JSON line in, one out. The bindings are the ones the provider features prepare. Nothing here decides anything.
  python local-providers.py <bindings.json> <the SDA kernel's Python source>
"""
import json
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, sys.argv[2])
from scenario_kernel.adapters.declared_provider_operation import resolve_declared_provider  # noqa: E402

with open(sys.argv[1], encoding='utf-8') as file:
    bindings = json.load(file)
providers = {b['overlay_binding_json']['mechanicId']: resolve_declared_provider(b['provider_entry_json'], {}, {'sdaRoot': '/none'}) for b in bindings}
for line in sys.stdin:
    asked = json.loads(line)
    try:
        answer = {'answer': providers[asked['port']](asked['sent'], None)['outcomeValue']}
    except Exception as stopped:
        answer = {'stopped': str(stopped)}
    print(json.dumps(answer), flush=True)
