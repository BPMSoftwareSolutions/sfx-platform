const { contextBridge, ipcRenderer } = require('electron');
if (process.isMainFrame) contextBridge.exposeInMainWorld('sidefx', Object.freeze({
  status: () => ipcRenderer.invoke('desktop:status'),
  connect: endpoint => ipcRenderer.invoke('desktop:connect', endpoint),
  verify: () => ipcRenderer.invoke('desktop:verify'),
  login: credentials => ipcRenderer.invoke('desktop:login', credentials),
  logout: () => ipcRenderer.invoke('desktop:logout'),
  importContract: () => ipcRenderer.invoke('desktop:import-contract'),
  importProjects: () => ipcRenderer.invoke('desktop:import-projects'),
  exportDraft: draft => ipcRenderer.invoke('desktop:export-draft', draft)
}));
