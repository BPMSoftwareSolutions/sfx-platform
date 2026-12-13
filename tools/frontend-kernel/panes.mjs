// The page must be at the harness origin and must not have started Explorer.
// Import only the module under comparison and reproduce Explorer's first call.
export async function observe(page, address, args) {
  return page.evaluate(async ({ address, html, regionId, landmark, glyphs }) => {
    const need = (condition, reason) => {
      if (!condition) throw Error(reason);
    };
    const snap = node => ({
      type: node.nodeType,
      name: node.nodeName,
      local: node.localName ?? null,
      ns: node.namespaceURI ?? null,
      prefix: node.prefix ?? null,
      value: node.nodeValue,
      attributes: Array.from(node.attributes ?? [], attr =>
        [attr.name, attr.localName, attr.namespaceURI, attr.prefix, attr.value]),
      children: Array.from(node.childNodes, snap)
    });
    const module = await import(address);
    const { mountPane, consoleSlots, headerSlots, icon } = module;
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    const originalRoot = parsed.getElementById(regionId);
    need(originalRoot, 'The consumer HTML must declare its console region');
    const root = document.importNode(originalRoot, true);
    document.body.append(root);
    try {
      const inspectMount = (map, at) => {
        need(Object.getPrototypeOf(map) === Map.prototype, 'mountPane must return a native Map');
        const pane = root.firstElementChild;
        need(root.childNodes.length === 1 && pane.localName === landmark, 'The requested landmark must replace the region contents');
        need(map.size > 0 && map.size === pane.childNodes.length, 'Each slot must have exactly one host');
        const keys = [...map.keys()];
        const nodes = [...map.values()];
        need(nodes.every((node, i) => node === pane.children[i] && map.get(node.dataset.slot) === node), 'Map entries must hold the corresponding mounted hosts in DOM order');
        need(nodes.every(node => node.isConnected && node.ownerDocument === document), 'The returned hosts must belong to the live document');
        for (const svg of pane.querySelectorAll('svg')) {
          need(svg.namespaceURI === 'http://www.w3.org/2000/svg' && svg.firstElementChild?.namespaceURI === svg.namespaceURI, 'Mounted svg and use must be SVG elements');
        }
        return { at, keys, tree: snap(root), html: root.outerHTML, nodeNames: nodes.map(node => node.nodeName) };
      };

      const before = snap(root);
      const first = mountPane(root, landmark, consoleSlots());
      const originalCall = inspectMount(first, 'consumer');
      const firstLandmark = root.firstChild;
      const slots = consoleSlots();
      const sampleSlots = (make, factory) => {
        const independent = make();
        need(Object.getPrototypeOf(factory) === Object.prototype && independent !== factory, 'Slot exports must return fresh plain objects');
        return Object.entries(factory).map(([key, produce]) => {
          need(typeof produce === 'function', `${key} must be a slot factory`);
          const first = produce();
          const initial = first.map(snap);
          const installed = document.createDocumentFragment();
          installed.append(...first);
          const again = produce();
          const other = independent[key]();
          need([first, again, other].every(Array.isArray), `${key} must produce an array`);
          return { key, initial, again: again.map(snap), independent: other.map(snap),
            freshArray: first !== again && first !== other,
            sameChildren: again.map((node, i) => node === first[i]),
            independentChildren: other.map((node, i) => node !== first[i]),
            stillInstalled: again.map(node => node.parentNode === installed),
            owned: [first, again, other].every(nodes => nodes.every(node => node.ownerDocument === document)) };
        });
      };
      const consoleCallbacks = sampleSlots(consoleSlots, slots);
      const headerCallbacks = sampleSlots(headerSlots, headerSlots());
      const second = mountPane(root, landmark, slots);
      const secondMount = inspectMount(second, 'fresh slots');
      const secondLandmark = root.firstChild;
      const third = mountPane(root, landmark, slots);
      const thirdMount = inspectMount(third, 'reused slots');
      need([firstLandmark, secondLandmark].every(node => !node.isConnected && node.parentNode === null), 'Earlier landmarks must be completely replaced');
      need(first !== second && second !== third, 'Each mount must return a fresh Map');
      need([...third].every(([name, node]) => second.get(name) !== node && !second.get(name)?.isConnected &&
        [...node.children].every((child, i) => child !== second.get(name)?.children[i])), 'A reused console slot must create fresh hosts and contents');

      const icons = glyphs.map(glyph => {
        const node = icon(glyph), again = icon(glyph);
        const use = node.firstElementChild;
        need(node instanceof SVGSVGElement && use instanceof SVGUseElement, `${glyph} must create native svg and use objects`);
        need(node.localName === 'svg' && use.localName === 'use' && node.childNodes.length === 1, `${glyph} must create an svg containing exactly one use`);
        need(use.getAttribute('href') === '#i-' + glyph && node !== again && use !== again.firstElementChild, `${glyph} must produce a new SVG icon with the declared glyph`);
        return { glyph, tree: snap(node), html: node.outerHTML, detached: node.parentNode === null,
          owned: node.ownerDocument === document && use.ownerDocument === document };
      });
      const exported = Object.entries(module).map(([key, item]) => [key, typeof item]);
      return { exported, before, mounts: [originalCall, secondMount, thirdMount], consoleCallbacks, headerCallbacks, icons };
    } finally {
      root.remove();
    }
  }, { address, ...args });
}
