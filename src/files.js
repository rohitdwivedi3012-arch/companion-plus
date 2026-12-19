// Phase 6: prescriptions kept only in this browser (IndexedDB), never sent to Companion+, Supabase or
// Vercel. Each file is tagged with the account that added it, so another account on the same device
// can't see it.
const DB = 'companion-files', STORE = 'rx'

function open() {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' }).createIndex('owner', 'owner')
    r.onsuccess = () => ok(r.result)
    r.onerror = () => no(r.error)
    r.onblocked = () => no(new Error('blocked'))
  })
}
async function run(mode, fn) {
  const db = await open()
  try {
    return await new Promise((ok, no) => {
      const t = db.transaction(STORE, mode), out = fn(t.objectStore(STORE))
      t.oncomplete = () => ok(out?.result)
      t.onerror = t.onabort = () => no(t.error || new Error('aborted'))
    })
  } finally { db.close() }
}

export const files = {
  works: () => 'indexedDB' in window,
  // Newest first.
  list: async owner => ((await run('readonly', s => s.index('owner').getAll(owner))) || []).sort((a, b) => b.added.localeCompare(a.added)),
  add: f => run('readwrite', s => s.put(f)),
  remove: id => run('readwrite', s => s.delete(id)),
  // Used when the account is deleted.
  async removeAll(owner) { for (const f of await files.list(owner)) await files.remove(f.id) },
  // Asks the browser not to clear these files when space runs low. It may still say no.
  keep: () => navigator.storage?.persist?.().catch(() => false),
}
