// Retire the previous product's service worker without deleting its stored data.
// Normal activation waits until all clients of the old worker have closed.
self.addEventListener('activate', event => event.waitUntil(self.registration.unregister()));
