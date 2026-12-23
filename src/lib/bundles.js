// Replace one verified bundle in a single transaction. Shared by page and worker.
let database;
export function openLibrary() {
  return (database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("wildready-downloads", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("bundles");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  }));
}
export async function libraryEntry(key, value) {
  const db = await openLibrary();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      "bundles",
      value === undefined ? "readonly" : "readwrite",
    );
    const store = tx.objectStore("bundles");
    const request =
      value === undefined
        ? store.get(key)
        : value === null
          ? store.delete(key)
          : store.put(value, key);
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}
