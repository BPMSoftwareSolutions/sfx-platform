// The desktop's bridge to the one shell (live-circuit/circuit/shell.js reads window.sidefx): the session and workspace
// the native process keeps, the theme kept across launches, a new window at one of the app's pages, a walk of another
// of its pages, the application menu's commands, and the operating system's open and save dialogs. Only a window's own
// page receives it; the session's bearer never crosses it.
const { contextBridge, ipcRenderer } = require('electron');
const invoke = (name, value) => ipcRenderer.invoke('desktop:' + name, value);
const listen = (channel, listener, map) => {
  const receive = (_event, value) => listener(map(value));
  ipcRenderer.on(channel, receive);
  return () => ipcRenderer.removeListener(channel, receive);
};
if (process.isMainFrame) contextBridge.exposeInMainWorld('sidefx', Object.freeze({
  shell: true,
  status: () => invoke('status'),
  connect: endpoint => invoke('connect', endpoint),
  verify: () => invoke('verify'),
  login: credentials => invoke('login', credentials),
  logout: () => invoke('logout'),
  preference: (key, value) => invoke('preference', { key, value }),
  openTab: href => invoke('open-tab', href),
  walk: request => invoke('walk', request),
  onSessionRequired: listener => listen('desktop:session-required', listener, state => ({ reason: state?.reason })),
  onCommand: listener => listen('desktop:command', listener, id => String(id)),
  importContract: () => invoke('import-contract'),
  importProjects: () => invoke('import-projects'),
  exportDraft: draft => invoke('export-draft', draft)
}));
