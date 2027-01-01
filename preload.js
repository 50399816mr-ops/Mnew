'use strict';
// Safe bridge: the renderer only sees these Excel functions (no Node access).
//
// Link flow (QA M1): choose() only returns a PENDING candidate — nothing is
// persisted and the confirmed file/watcher do not change. After inspecting
// the candidate via read() (which reads the pending candidate while one is
// pending) the renderer MUST call confirmLink() to persist/switch, or
// cancelLink() to abandon it. write() always writes to the confirmed file;
// a write before confirmLink() discards the pending candidate.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronExcel', {
  isElectron: true,
  sharedInfo: () => ipcRenderer.invoke('shared:info'),
  refocus: () => ipcRenderer.send('win:refocus'),
  sharedChoose: () => ipcRenderer.invoke('shared:choose'),
  sharedConfirm: (path) => ipcRenderer.invoke('shared:confirm', path),
  sharedCancel: () => ipcRenderer.invoke('shared:cancel'),
  sharedOff: () => ipcRenderer.invoke('shared:off'),
  sharedRead: () => ipcRenderer.invoke('shared:read'),
  sharedWrite: (bytes, expectedHash) => ipcRenderer.invoke('shared:write', bytes, expectedHash),
  info: () => ipcRenderer.invoke('excel:info'),
  read: () => ipcRenderer.invoke('excel:read'),
  write: (bytes, expectedHash) => ipcRenderer.invoke('excel:write', bytes, expectedHash),
  durableLoadSync: () => ipcRenderer.sendSync('state:load-sync'),
  durableSaveSync: (patch) => ipcRenderer.sendSync('state:save-sync', patch),
  choose: () => ipcRenderer.invoke('excel:choose'),
  confirmLink: (path) => ipcRenderer.invoke('excel:confirm-link', path),
  cancelLink: () => ipcRenderer.invoke('excel:cancel-link'),
  onExternalChange: (callback) => {
    if (typeof callback !== 'function') return;
    ipcRenderer.on('excel:external-change', (_event, payload) => callback(payload));
  }
});

contextBridge.exposeInMainWorld('electronExport', {
  isElectron: true,
  saveAccess: (payload) => ipcRenderer.invoke('export:save-access', payload),
  openPdf: (payload) => ipcRenderer.invoke('print:open-pdf', payload)
});

// qa64: جسر قاعدة SQLite مصدر الحقيقة — حفظ فوري بمعاملة، وExcel مرآة/تصدير.
contextBridge.exposeInMainWorld('electronDb', {
  isElectron: true,
  bootstrap: (opts) => ipcRenderer.invoke('db:bootstrap', opts || {}),
  querySync: (method, args) => ipcRenderer.sendSync('db:query-sync', { method, args: args || {} }),
  mirrorNow: () => ipcRenderer.invoke('db:mirror-now'),
  exportDialog: (filename) => ipcRenderer.invoke('db:export-dialog', { filename }),
  importInspect: (bytes) => ipcRenderer.invoke('db:import-inspect', bytes),
  importApply: (tempPath) => ipcRenderer.invoke('db:import-apply', { tempPath }),
  onEvent: (callback) => {
    if (typeof callback !== 'function') return;
    ipcRenderer.on('db:event', (_event, payload) => callback(payload));
  },
  status: () => ipcRenderer.invoke('db:status'),
  migrateShadow: (force) => ipcRenderer.invoke('db:migrate-shadow', { force: !!force }),
  verify: () => ipcRenderer.invoke('db:verify'),
  integrity: () => ipcRenderer.invoke('db:integrity'),
  queryDocs: (opts) => ipcRenderer.invoke('db:query-docs', opts || {}),
  getDoc: (collection, idOrSeq) => ipcRenderer.invoke('db:get-doc', { collection, idOrSeq }),
  movements: (opts) => ipcRenderer.invoke('db:movements', opts || {}),
  supplierAccounts: (opts) => ipcRenderer.invoke('db:supplier-accounts', opts || {}),
  queryItems: (opts) => ipcRenderer.invoke('db:query-items', opts || {}),
  findByBarcode: (code) => ipcRenderer.invoke('db:find-barcode', { code }),
  saveChangeSet: (change) => ipcRenderer.invoke('db:save-changeset', change || {}),
  exportExcel: (outPath, opts) => ipcRenderer.invoke('db:export-excel', { ...(opts || {}), outPath }),
  backup: (outPath) => ipcRenderer.invoke('db:backup', { outPath }),
  restore: (fromPath) => ipcRenderer.invoke('db:restore', { fromPath })
});
