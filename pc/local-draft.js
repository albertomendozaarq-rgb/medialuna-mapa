const key = new URL('./editor.html', location.href).pathname;
let database;
function openDatabase() {
  return database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('medialuna-editor', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('drafts');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function draftTransaction(mode, run) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('drafts', mode);
    const request = run(tx.objectStore('drafts'));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}
export const readDraft = () => draftTransaction('readonly', store => store.get(key));
export const writeDraft = draft => draftTransaction('readwrite', store => store.put(draft, key));

// A preview is a separate local snapshot and never publishes the draft.
export const readPreview = () => draftTransaction('readonly', store => store.get(key + ':preview'));
export const writePreview = preview => draftTransaction('readwrite', store => store.put(preview, key + ':preview'));
