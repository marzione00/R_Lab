// The site has moved: this worker takes the place of the old one, removes the copies kept in this browser and
// retires. The projects are in other databases, which it does not touch. An open tab goes on working.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  const prefix = 'lab-r-shell-' + new URL(self.registration.scope).pathname + ':';
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith(prefix)).map(key => caches.delete(key))))
    .then(() => self.registration.unregister()));
});
