"""run-objective-scenarios' rules on the SDA Python kernel's own code, by the declared program of their provider.

    python kernel-check.py <scenario-driven-architecture root> <entry.json> <step input.json> <step configuration.json> <answer.json>

The entry is resolved and run as the kernel resolves a declared provider (declared_provider_operation), so this checks the declaration too.
It stands for nothing on staging: the capability's fixture at activation does.
"""
import json
import sys
import time
from types import SimpleNamespace

root, entry, given, configuration, out = sys.argv[1:]
sys.path.insert(0, root + '/languages/python/src')
from scenario_kernel.adapters.declared_provider_operation import resolve_declared_provider  # noqa: E402

read = lambda path: json.load(open(path, encoding='utf-8'))
provider = resolve_declared_provider(read(entry), None, None)
context = SimpleNamespace(configuration={'binding': {'configuration': read(configuration)}})
value = read(given)
start = time.perf_counter()
answer = provider(value, context)['outcomeValue']
print('%.2f s' % (time.perf_counter() - start))
json.dump(answer, open(out, 'w', encoding='utf-8'), ensure_ascii=False)
