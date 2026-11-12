const { contextBridge, ipcRenderer } = require('electron');
if (process.isMainFrame) contextBridge.exposeInMainWorld('sidefx', Object.freeze({
  status: () => ipcRenderer.invoke('desktop:status'),
  connect: endpoint => ipcRenderer.invoke('desktop:connect', endpoint),
  verify: () => ipcRenderer.invoke('desktop:verify'),
  login: credentials => ipcRenderer.invoke('desktop:login', credentials),
  logout: () => ipcRenderer.invoke('desktop:logout'),
  onSessionRequired: listener => {
    const receive = (_event, state) => listener({ reason: state.reason });
    ipcRenderer.on('desktop:session-required', receive);
    return () => ipcRenderer.removeListener('desktop:session-required', receive);
  },
  importContract: () => ipcRenderer.invoke('desktop:import-contract'),
  importProjects: () => ipcRenderer.invoke('desktop:import-projects'),
  exportDraft: draft => ipcRenderer.invoke('desktop:export-draft', draft),
  downloadContent: selection => ipcRenderer.invoke('desktop:download-content', selection),
  openContent: selection => ipcRenderer.invoke('desktop:open-content', selection)
}));
