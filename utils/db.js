/**
 * IndexedDB wrapper for persisting champion brains between sessions.
 * Usage: const db = new EvoDatabase(); db.save(...); db.getAll(cb);
 */
class EvoDatabase {
    constructor() {
        this.db = null;
        const req = indexedDB.open('EvolutionSimulatorDB', 2);
        req.onupgradeneeded = e => {
            const d = e.target.result;
            if (!d.objectStoreNames.contains('champions')) {
                d.createObjectStore('champions', { keyPath: 'id', autoIncrement: true });
            }
        };
        req.onsuccess = e => { this.db = e.target.result; console.log('[EvoDb] Ready'); };
        req.onerror = e => console.error('[EvoDb] Error', e);
    }

    save(label, brainData, score) {
        if (!this.db) return;
        const tx = this.db.transaction('champions', 'readwrite');
        tx.objectStore('champions').add({ label, brainData, score, ts: Date.now() });
    }

    getAll(callback) {
        if (!this.db) { callback([]); return; }
        const req = this.db.transaction('champions', 'readonly')
            .objectStore('champions').getAll();
        req.onsuccess = e => callback(e.target.result || []);
        req.onerror = () => callback([]);
    }

    deleteAll() {
        if (!this.db) return;
        this.db.transaction('champions', 'readwrite').objectStore('champions').clear();
    }
}
