const key = new URL('./editor.html?v=20270101-3', location.href).pathname;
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
// Las máscaras de suelo pesan 16 MB: van en su propio registro y sólo se
// reescriben cuando cambian, no en cada edición de un objeto.
const masksKey = key + ':masks';
let writtenMasks = null;
export async function readDraft() {
  const draft = await draftTransaction('readonly', store => store.get(key));
  if (!draft || draft.masks) return draft; // formato anterior: todo junto
  const masks = await draftTransaction('readonly', store => store.get(masksKey));
  return masks ? { ...draft, masks } : draft;
}
export async function writeDraft({ masks, ...draft }) {
  const changed = masks && masks !== writtenMasks;
  await draftTransaction('readwrite', store => {
    if (changed) store.put(masks, masksKey);
    return store.put(draft, key);
  });
  if (changed) writtenMasks = masks;
}

// A preview is a separate local snapshot and never publishes the draft.
export const readPreview = () => draftTransaction('readonly', store => store.get(key + ':preview'));
export const writePreview = preview => draftTransaction('readwrite', store => store.put(preview, key + ':preview'));
