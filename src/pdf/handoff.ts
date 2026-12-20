// Carries a file chosen on the homepage over to a tool page.
// The file sits in this browser's own storage (IndexedDB) for the moment of the page change,
// and is deleted as soon as the tool page reads it. It is never sent anywhere.

const DB = 'shongken-handoff';
const STORE = 'files';
const KEY = 'pending';
const MAX_AGE_MS = 10 * 60 * 1000;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function stashFile(file: File, tool: 'word-to-pdf' | 'pdf-to-word'): Promise<boolean> {
  try {
    const db = await open();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put({ tool, at: Date.now(), name: file.name, type: file.type, data: file as Blob }, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}
/** Reads and deletes the waiting file in one step. Old or mismatched entries are deleted too. */
export async function takeFile(tool: 'word-to-pdf' | 'pdf-to-word'): Promise<File | null> {
  try {
    const db = await open();
    const rec = await new Promise<{ tool: string; at: number; name: string; type: string; data: Blob } | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const st = tx.objectStore(STORE);
      const get = st.get(KEY);
      get.onsuccess = () => { st.delete(KEY); };
      tx.oncomplete = () => resolve(get.result);
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    if (!rec || rec.tool !== tool || Date.now() - rec.at > MAX_AGE_MS) return null;
    return new File([rec.data], rec.name, { type: rec.type });
  } catch {
    return null;
  }
}
