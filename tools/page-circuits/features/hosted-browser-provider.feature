@capability:hosted-browser-provider
Feature: Prepare the provider that drives the hosted browser
  As an engineer
  I want the browser's four estate changes written from one reviewed source
  So that what the estate binds is exactly the code I tested.

  The browser does seven things: open a page, list what it shows, press, type, read, photograph and close.
  It reports what is on the page and does what it is asked. Which control to use, and whether a step was made, is the walk's to decide.
  A change is offered only when the one before it has its receipt: the library, then the port, then the identity, then the binding.
  Preparing writes nothing. No connection or password is in the source, the requests or the answer.

  Background:
    Given the input hosted-browser-provider-request.v1
      | field            | type         | what it is                                                        | schema                                                |
      | dependencyDigest | string       | The definition digest from the library's receipt, or nothing yet. | {"type":"string","pattern":"^([0-9a-f]{64})?$"}       |
      | providerDigest   | string       | The digest from the identity's receipt, or nothing yet.           | {"type":"string","pattern":"^([0-9a-f]{64})?$"}       |
      | replaces         | string, null | The identity it replaces. Nothing for the first one.              | {"type":["string","null"],"pattern":"^[0-9a-f]{64}$"} |
    When I prepare the provider
    Then it ends at one of its outcomes in hosted-browser-provider-result.v1
      | outcome  | classification | what it means                                               | decided by                    |
      | PREPARED | success        | I have every change I can make now.                         | prepared.status is "PREPARED" |
      | REFUSED  | failure        | A receipt is missing before this one. No change is offered. | prepared.status is "REFUSED"  |
    And it calls its providers
      | step     | provider                             | kind     | takes                                      | spec                                 | what it is asked for                  |
      | prepared | sda-authority-transformation-port.v1 | platform | dependencyDigest, providerDigest, replaces | sda-authority-transformation-port.v1 | Write the changes the receipts allow. |

  @scenario:first @providers:sda-authority-transformation-port.v1
  Scenario: Start with the library and the port
    Given no receipt yet
    When I prepare the provider
    Then I have its library, its port and the proposal to review
    And no identity and no binding are offered

    Examples: the fixtures that prove it
      | fixture              |
      | Nothing declared yet |

  @scenario:identity @providers:sda-authority-transformation-port.v1
  Scenario: Name the provider once its library is declared
    Given the library's receipt
    When I prepare it again
    Then its identity names that exact library

    Examples: the fixtures that prove it
      | fixture                 |
      | The library is declared |

  @scenario:binding @providers:sda-authority-transformation-port.v1
  Scenario: Bind the port once the provider is declared
    Given both receipts
    When I prepare it again
    Then the port is bound to that exact provider

    Examples: the fixtures that prove it
      | fixture           |
      | Both are declared |

  @scenario:out-of-order @providers:sda-authority-transformation-port.v1
  Scenario: Be refused out of order
    Given the identity's receipt without the library's
    When I prepare it
    Then no change is offered

    Examples: the fixtures that prove it
      | fixture                     |
      | An identity with no library |

    #@rule prepared.pid = "sfx-hosted-browser"
    #@rule prepared.port = "sfx-browser-port.v1"
    #@rule prepared.opid = "drive_hosted_browser"
    #@rule prepared.classification = "effect"
    #@rule prepared.description = "Open, list, press, type, read, photograph and close a page in the hosted browser, one walk's page at a time"
    #@rule prepared.promise = "The browser says what is on the page and does what it is asked, and decides nothing"
    #@rule prepared.source = {package:"urllib",version:"python standard library",vault:"sfx-vault-reference-open-port.v1",protocol:"W3C WebDriver over HTTPS",browser:"Chromium, one session at a time",application:"https://sidefx-web-staging.azurewebsites.net"}
    #@rule prepared.code = "_APPLICATION = 'https://sidefx-web-staging.azurewebsites.net'\n_ELEMENT = 'element-6066-11e4-a52e-4f735466cecf'\n\n_LIST = '''const sets = arguments[0].map(s => { try { return new Set(document.querySelectorAll(s)); } catch { return new Set(); } });\nconst one = t => String(t ?? '').replace(/\\\\s+/g, ' ').trim(), some = t => one(t).slice(0, 400);\nconst controls = [];\nfor (const e of document.querySelectorAll('*')) {\n  const of = sets.flatMap((s, i) => s.has(e) ? [i] : []);\n  if (!of.length) continue;\n  const a = n => e.getAttribute(n), tag = e.tagName.toLowerCase(), field = ['input', 'textarea', 'select'].includes(tag);\n  const facts = { tag, type: field ? e.type : null, editable: e.isContentEditable, role: a('role'), own: a('data-t'), form: a('data-form'), label: some(a('aria-label')),\n    by: some((a('aria-labelledby') ?? '').split(/\\\\s+/).map(i => i && document.getElementById(i)?.textContent).join(' ')),\n    asks: field ? some(a('placeholder')) : null, written: field ? some(e.labels?.[0]?.textContent) : null, sent: field ? some(a('name')) : null,\n    caption: ['button', 'submit', 'reset'].includes(e.type) && field ? some(e.value) : null, text: field ? null : some(e.textContent), title: some(a('title')) };\n  const states = [[!e.getClientRects().length, 'not laid out'], [e.checkVisibility?.({ visibilityProperty: true, checkVisibilityCSS: true }) === false, 'hidden'],\n    [e.matches('[disabled],:disabled'), 'disabled'], [e.readOnly, 'read-only'], [a('aria-disabled') === 'true', 'said to be disabled'],\n    [e.parentElement?.closest('[disabled],fieldset:disabled,[aria-disabled=\"true\"]'), 'inside a disabled part']].filter(s => s[0]).map(s => s[1]);\n  controls.push({ ref: e, of, states, ...Object.fromEntries(Object.entries(facts).filter(f => f[1])) });\n}\nreturn { at: location.href, words: one(document.body?.innerText), controls };'''\n\n_THERE = '''const one = t => String(t ?? '').replace(/\\\\s+/g, ' ').trim().toLowerCase();\nreturn arguments[0].some(u => {\n  try {\n    return [...document.querySelectorAll(u.of)].some(e => (!u.shown || e.getClientRects().length && !e.disabled && e.getAttribute('aria-disabled') !== 'true')\n      && (!u.holds || ['aria-label', 'placeholder', 'name', 'title', 'value'].some(n => one(e.getAttribute(n)).includes(u.holds)) || one(e.textContent).includes(u.holds)));\n  } catch { return false; }\n});'''\n\n_TYPE = '''const [e, text] = arguments;\ne.focus();\nif (e.isContentEditable) e.textContent = text;\nelse Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value').set.call(e, text);\nfor (const kind of ['input', 'change']) e.dispatchEvent(new Event(kind, { bubbles: true }));\nreturn { exact: (e.isContentEditable ? e.textContent : e.value) === text };'''\n\n_READ = '''const e = arguments[0];\nif (['input', 'textarea', 'select'].includes(e.tagName.toLowerCase())) return { text: e.value };\nconst copy = e.cloneNode(true);\nfor (const code of copy.querySelectorAll('style,script,template,noscript')) code.remove();\nreturn { text: copy.textContent };'''\n\n_SAYS = {'element click intercepted': 'CONTROL_COVERED', 'element not interactable': 'CONTROL_NOT_REACHED', 'stale element reference': 'CONTROL_GONE',\n         'no such element': 'CONTROL_GONE', 'invalid session id': 'CLOSED', 'no such window': 'CLOSED', 'script timeout': 'TIMED_OUT', 'session not created': 'NOT_STARTED'}\n\n\nclass _Said(Exception):\n    pass\n\n\ndef _connect(secret):\n    from base64 import b64encode\n    from urllib.parse import urlsplit, unquote\n    import json\n    import urllib.error\n    import urllib.request as web\n    at = urlsplit(secret.strip())\n    if at.scheme != 'https' or not at.hostname or not at.username or not at.password or at.path not in ('', '/') or at.query:\n        raise ValueError()\n    base = at.scheme + '://' + at.hostname + (':' + str(at.port) if at.port else '')\n    who = b64encode((unquote(at.username) + ':' + unquote(at.password)).encode()).decode()\n\n    class Stay(web.HTTPRedirectHandler):\n        def redirect_request(self, *a):\n            return None\n    line = web.build_opener(web.ProxyHandler({}), Stay())\n\n    def ask(method, path, body=None, within=90):\n        sent = web.Request(base + path, None if body is None else json.dumps(body).encode(), {'Authorization': 'Basic ' + who, 'Content-Type': 'application/json'}, method=method)\n        try:\n            with line.open(sent, timeout=within) as told:\n                return json.loads(told.read())['value']\n        except urllib.error.HTTPError as exc:\n            try:\n                said = json.loads(exc.read())['value']['error']\n            except Exception:\n                said = 'refused'\n            raise _Said(said) from None\n    return ask\n\n\ndef _find(ask, walk):\n    for node in ask('GET', '/status')['nodes']:\n        for slot in node['slots']:\n            held = slot.get('session')\n            if held and held['capabilities'].get('se:name') == walk:\n                return '/session/' + held['sessionId']\n    raise _Said('invalid session id')\n\n\ndef _open(ask, walk, address):\n    import re\n    if not re.fullmatch('(https?:/)?/([^/].*)?', address):\n        raise ValueError()\n    told = ask('POST', '/session', dict(capabilities=dict(alwaysMatch={'browserName': 'chrome', 'se:name': walk, 'timeouts': dict(pageLoad=60000, script=30000),\n               'goog:chromeOptions': dict(args=['--headless=new', '--disable-dev-shm-usage', '--window-size=1440,900'])})), 220)\n    at = '/session/' + told['sessionId']\n    try:\n        ask('POST', at + '/url', dict(url=_APPLICATION + address if address.startswith('/') else address))\n    except _Said as said:\n        if str(said) != 'timeout':\n            ask('DELETE', at)\n            raise _Said('page not reached') from None\n    return at\n\n\ndef _do(ask, at, wants):\n    from time import monotonic, sleep\n    does, run = wants['does'], lambda script, *args: ask('POST', at + '/execute/sync', dict(script=script, args=list(args)))\n    part = {_ELEMENT: wants.get('ref')}\n    if does == 'list':\n        def rest(seconds):\n            for left in range(min(max(int(seconds), 0), 540), 0, -30):\n                sleep(min(left, 30))\n                ask('GET', at + '/url')\n        rest(wants['rest'])\n        ends = monotonic() + min(max(int(wants['within']), 0), 540)\n        while wants['until'] and not run(_THERE, wants['until']) and monotonic() < ends:\n            sleep(1)\n        try:\n            told = run(_LIST, wants['of'])\n        except _Said as said:\n            if str(said) != 'unexpected alert open':\n                raise\n            told = run(_LIST, wants['of'])\n        for c in told['controls']:\n            c['ref'] = c['ref'][_ELEMENT]\n        return told\n    if does == 'press':\n        ask('POST', at + '/element/' + wants['ref'] + '/click', {})\n        return {}\n    if does == 'type':\n        return run(_TYPE, part, wants['text'])\n    if does == 'read':\n        return run(_READ, part)\n    if does == 'photograph':\n        return dict(picture=ask('GET', at + '/screenshot'))\n    if does == 'close':\n        ask('DELETE', at)\n        return {}\n    raise ValueError()\n\n\ndef provide(opened):\n    import re\n    context = opened.get('context') if isinstance(opened, dict) else None\n    context = context if isinstance(context, dict) else {}\n    request, did = context.get('request'), []\n\n    def told(code=None):\n        return dict(answered=bool(did) and code is None, code=code and 'BROWSER_' + code, did=did, state=context.get('state'))\n    if not isinstance(request, dict) or not request.get('do'):\n        return told()\n    if request.get('browser') != 'fresh':\n        return told('NOT_HAD')\n    if opened.get('contractId') != 'vault-credential-result.v1' or opened.get('status') != 'READ' or context.get('credentialReference') != 'SFX_HOSTED_BROWSER':\n        return told('CREDENTIAL_ABSENT')\n    try:\n        ask = _connect(opened['value'])\n    except Exception:\n        return told('CONNECTION_NOT_READ')\n    try:\n        walk, at = request['walk'], None\n        if not re.fullmatch('[-a-z0-9]{8,80}', walk):\n            raise ValueError()\n        for wants in request['do']:\n            if wants['does'] == 'open':\n                at, answer = _open(ask, walk, wants['address']), {}\n            else:\n                at = at or _find(ask, walk)\n                answer = _do(ask, at, wants)\n            did.append(dict(does=wants['does'], **answer))\n        return told()\n    except _Said as said:\n        return told('PAGE_NOT_REACHED' if str(said) == 'page not reached' else _SAYS.get(str(said), 'REFUSED'))\n    except (KeyError, TypeError, ValueError):\n        return told('REQUEST_NOT_READ')\n    except Exception:\n        return told('NOT_REACHED')\n"
    #@rule prepared.params = [{name:"request",source:"input",path:""}]
    #@rule prepared.result = {from:"value"}
    #@rule prepared.module = [{bind:"builtins",invocation:"import_module",arguments:[literalOf("builtins")]},{bind:"types",invocation:"import_module",arguments:[literalOf("types")]},{bind:"provider",invocation:"types.ModuleType",arguments:[literalOf(opid)]}]
    #@rule prepared.methods = [{bind:"code",invocation:"builtins.compile",arguments:[literalOf(code),literalOf(concat("<",pid,">")),literalOf("exec")]},{invocation:"builtins.exec",arguments:[fromOf("scope","code"),fromOf("scope","provider.__dict__")]},{bind:"value",invocation:"provider.provide",arguments:[fromOf("scope","request")]}]
    #@rule prepared.program = flat-map([module,methods],part,part)
    #@rule prepared.operationEntry = {operationId:opid,parameters:params,result:result,program:program}
    #@rule prepared.profile = {providerProfileId:pid,language:"python",providerModule:"importlib",providerExport:"import_module",effectClassification:classification,operations:[operationEntry]}
    #@rule prepared.ports = [{id:port,op:opid,provider:pid}]
    #@rule prepared.entries = [{port:port,language:"python",entry:profile}]
    #@rule prepared.levels = [{id:"dependency",inputs:{kind:"library",source:source}},{id:"mechanic",inputs:{ports:ports}},{id:"entries",inputs:{entries:entries}},{id:"identity",inputs:{name:description,kind:"library"}},{id:"role",inputs:{kind:"library"}},{id:"registry",inputs:{entries:entries,ports:ports}},{id:"ports",inputs:{ports:ports,credential:"SFX_HOSTED_BROWSER",settings:{sessions:1,browser:"fresh"}}},{id:"slots",inputs:{circuits:["walk-one-step"]}}]
    #@rule prepared.ref = concat("sidefx:dependencies/",pid)
    #@rule prepared.proof = "sidefx:capabilities/walk-one-step"
    #@rule prepared.dpin = concat("sha256:",dependencyDigest)
    #@rule prepared.ppin = concat("sha256:",providerDigest)
    #@rule prepared.profilePin = concat("sha256:",sha256(json-stringify([profile])))
    #@rule prepared.dependency = {dependencyId:pid,meaning:description,objectGraphClosure:"object-graph.v1",source:source,runtimes:{python:{package:"importlib",export:"import_module",modules:["base64","json","re","time","urllib"]}},operations:[{operationId:opid,meaning:description,parameters:params,result:result,programs:{python:program}}]}
    #@rule prepared.mechanic = {projectionTarget:"python",status:"DECLARED",implementationRef:ref,authority:{mode:"capability",name:port,userStory:{actor:"an engineer",intent:description,outcome:promise}}}
    #@rule prepared.details = {profileType:"sda-provider-profile.v2",profileId:pid,providerId:pid,mechanicIds:[port],implementationRef:ref,effectClassification:classification,determinism:"testimony-governed",conformanceRefs:[proof],physicalPrimitiveProfiles:[],sourceAuthorityDigest:dpin,profileDigest:profilePin}
    #@rule prepared.identity = {providerId:pid,name:description,declarationProfile:"sda-platform-capability-catalog.v1",effectClassification:classification,profile:details,dependency:{objectKind:"DEPENDENCY",namespace:"sidefx:dependencies",id:pid,definitionDigest:dpin,operationId:opid},providerProfiles:[profile],capabilities:[{capabilityId:port,kind:"graph-profile",projectionTarget:"python",status:"DECLARED",implementationRef:concat(ref,"#operations/",opid,"/programs/python"),conformanceRef:proof}]}
    #@rule prepared.bindingEntry = {providerProfileId:pid,language:"python",module:"importlib",export:"import_module",effectClassification:classification,operations:[operationEntry],sourceProviderDefinitionDigest:ppin}
    #@rule prepared.overlay = {mechanicId:port,providerProfileId:pid,providerProfileDigest:profilePin,implementationRef:ref}
    #@rule prepared.depKind = "model-declare-semantic-object"
    #@rule prepared.portKind = "model-declare-platform-capability"
    #@rule prepared.idKind = "model-declare-provider-identity"
    #@rule prepared.bindKind = "model-declare-port-provider-binding"
    #@rule prepared.identityChange = {provider_id:pid,catalog_json:identity,expected_digest:replaces}
    #@rule prepared.changes = [{kind:depKind,fields:{object_kind:"DEPENDENCY",namespace_id:"sidefx:dependencies",declared_id:pid,semantics_json:dependency}},{kind:portKind,fields:{capability_id:port,semantics_json:mechanic}},{kind:idKind,fields:identityChange},{kind:bindKind,fields:{namespace_id:"sidefx:capability:run-declared-graph",port_id:"run-declared-graph-execute",provider_entry_json:bindingEntry,overlay_binding_json:overlay}}]
    #@rule prepared.payloads = map(changes,c,json-stringify(merge({contractId:concat(c.kind,"-change.v1")},c.fields,{verificationCapabilityId:"read-harness-authoring-state",preflight:{input:{changeKind:c.kind,includeDefinitions:true},expected:{disposition:"terminated"}},route:{resolvedDisposition:"terminated"}})))
    #@rule prepared.declared = equals(length(dependencyDigest),64)
    #@rule prepared.published = equals(length(providerDigest),64)
    #@rule prepared.canBind = and(declared,published)
    #@rule prepared.ready = or(declared,equals(providerDigest,""))
    #@rule prepared.proposal = {providerId:pid,isNew:true,levels:levels,previous:null,action:"review",reviewed:null}
    #@rule prepared = {contractId:"hosted-browser-provider-result.v1",status:if(ready,"PREPARED","REFUSED"),providerId:pid,port:port,classification:classification,dependency:if(ready,payloads.0,null),mechanic:if(ready,payloads.1,null),identity:if(declared,payloads.2,null),binding:if(canBind,payloads.3,null),library:if(declared,dpin,null),provider:if(canBind,ppin,null),profileDigest:profilePin,proposal:if(ready,proposal,null)}
    #@answer {"type":"object","additionalProperties":false,"required":["contractId","status","providerId","port","classification","dependency","mechanic","identity","binding","profileDigest","proposal","library","provider"],"properties":{"contractId":{"const":"hosted-browser-provider-result.v1"},"status":{"enum":["PREPARED","REFUSED"]},"providerId":{"type":"string"},"port":{"type":"string"},"classification":{"enum":["effect","observation"]},"dependency":{"type":["string","null"]},"mechanic":{"type":["string","null"]},"identity":{"type":["string","null"]},"binding":{"type":["string","null"]},"profileDigest":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"},"proposal":{"type":["object","null"]},"library":{"type":["string","null"],"description":"The library the identity names."},"provider":{"type":["string","null"],"description":"The provider the binding names."}}}
    #@case {"label":"Nothing declared yet","given":{"dependencyDigest":"","providerDigest":"","replaces":null},"answers":{},"outcome":"PREPARED","check":{"status":"PREPARED","providerId":"sfx-hosted-browser","port":"sfx-browser-port.v1","classification":"effect","identity":null,"binding":null,"library":null,"provider":null,"profileDigest":"sha256:6b06f588ea19aaa9e49edb1630e69956bdc3a5147de27ad6bbe70a2602823468"}}
    #@case {"label":"The library is declared","given":{"dependencyDigest":"f1726c6e8e62ab7cf42904be6e3fc5f04d7381d241bfccda2a449b5c0b6d96ef","providerDigest":"","replaces":null},"answers":{},"outcome":"PREPARED","check":{"status":"PREPARED","providerId":"sfx-hosted-browser","port":"sfx-browser-port.v1","binding":null,"library":"sha256:f1726c6e8e62ab7cf42904be6e3fc5f04d7381d241bfccda2a449b5c0b6d96ef","provider":null}}
    #@case {"label":"Both are declared","given":{"dependencyDigest":"f1726c6e8e62ab7cf42904be6e3fc5f04d7381d241bfccda2a449b5c0b6d96ef","providerDigest":"0d89223af850c940bab41c2f2b2d90535d7e7e8d9e28b6cc67735956789f2a26","replaces":null},"answers":{},"outcome":"PREPARED","check":{"status":"PREPARED","providerId":"sfx-hosted-browser","port":"sfx-browser-port.v1","library":"sha256:f1726c6e8e62ab7cf42904be6e3fc5f04d7381d241bfccda2a449b5c0b6d96ef","provider":"sha256:0d89223af850c940bab41c2f2b2d90535d7e7e8d9e28b6cc67735956789f2a26"}}
    #@case {"label":"An identity with no library","given":{"dependencyDigest":"","providerDigest":"0d89223af850c940bab41c2f2b2d90535d7e7e8d9e28b6cc67735956789f2a26","replaces":null},"answers":{},"outcome":"REFUSED","check":{"status":"REFUSED","dependency":null,"mechanic":null,"identity":null,"binding":null,"proposal":null}}
