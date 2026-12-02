const DB_NAME = 'studyos-share-inbox'
const STORE_NAME = 'shares'

function openShareDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function saveSharedPayload(payload) {
  const db = await openShareDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put(payload)
    tx.oncomplete = () => { db.close(); resolve(true) }
    tx.onerror = () => { db.close(); reject(tx.error) }
  })
}

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'POST' || url.pathname !== '/' || url.searchParams.get('capture') !== '1') return

  event.respondWith((async () => {
    try {
      const form = await event.request.formData()
      const file = form.getAll('files').find((entry) => entry instanceof File && entry.size > 0) || null
      const id = crypto.randomUUID()
      await saveSharedPayload({
        id,
        title: String(form.get('title') || ''),
        text: String(form.get('text') || ''),
        url: String(form.get('url') || ''),
        file,
      })
      return Response.redirect('/?capture=1&shareId=' + encodeURIComponent(id), 303)
    } catch (error) {
      console.error('StudyOS could not receive shared content', error)
      return Response.redirect('/?capture=1&shareError=1', 303)
    }
  })())
})
