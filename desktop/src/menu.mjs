// The desktop's application menu, on Windows, Linux and macOS alike, drawn from the one navigation and the desktop's shell
// document (live-circuit/circuit/shell/data: navigation.json, shells/desktop.json). Each item is one of the navigation's
// commands, in its words with its keys, an operating system role in the words the shell document gives it, or the places.
// A command or place the person picks is sent to the page in the focused window, whose shell runs it (command(id)).
// Keys the page answers itself (the palette, the rail, the shortcuts) are shown beside their items and not registered
// again, so a key runs its command once.
const ANSWERED = new Set(['palette', 'rail', 'shortcuts']);
const ARROWS = { '←': 'Left', '→': 'Right', '↑': 'Up', '↓': 'Down' };

// The navigation's pc keys ("Ctrl K", "Alt ←") as an Electron accelerator; null for a key no menu holds (a click, a
// bare character the page reads as typing).
export function accelerator(keys) {
  const parts = String(keys ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return null;
  const mods = parts.slice(0, -1), key = parts.at(-1);
  if (!mods.every(m => ['Ctrl', 'Alt', 'Shift'].includes(m)) || key === 'Click') return null;
  return [...mods.map(m => (m === 'Ctrl' ? 'CmdOrCtrl' : m)), ARROWS[key] ?? key].join('+');
}

const ROLES = {
  close: r => [{ role: 'close', label: r.label, accelerator: 'CmdOrCtrl+W' }],
  quit: r => [{ role: 'quit', label: r.label }],
  edit: () => [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }],
  zoom: () => [{ role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' }],
  fullscreen: r => [{ role: 'togglefullscreen', label: r.label }],
  window: (r, mac) => [{ role: 'minimize' }, { role: 'zoom' }, ...(mac ? [{ role: 'front' }] : [])],
};

export function menuTemplate(nav, shell, { mac, command }) {
  const commands = new Map(nav.commands.map(c => [c.id, c])), roles = new Map((shell.roles ?? []).map(r => [r.id, r]));
  const itemsOf = it => {
    if (it.command) {
      const c = commands.get(it.command), keys = accelerator(c.keys?.pc);
      return [{ id: 'command-' + c.id, label: c.label, ...(keys ? { accelerator: keys, ...(ANSWERED.has(c.id) ? { registerAccelerator: false } : {}) } : {}),
        click: () => command(c.id) }];
    }
    if (it.role) return ROLES[it.role](roles.get(it.role), mac);
    if (it.places) return [{ type: 'separator' }, ...nav.places.map(p => ({ id: 'place-' + p.id, label: p.label, click: () => command(p.id) }))];
    return [];
  };
  const menus = shell.menu.map(m => ({ label: m.label, submenu: m.items.flatMap(itemsOf) }));
  return mac ? [{ role: 'appMenu' }, ...menus] : menus;
}
