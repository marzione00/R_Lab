// Leads to the same page of the new address, with the lesson and the language asked for. The copy of the site that
// worked without network is given back first: otherwise the browser would go on showing the old pages.
(async () => {
  'use strict';
  const link = document.getElementById('nuovo'), target = new URL(link.href);
  for (const [name, value] of new URLSearchParams(location.search)) if (name !== 'v') target.searchParams.set(name, value);
  target.hash = location.hash;
  link.href = target.href;
  const forget = async () => {
    const registration = await navigator.serviceWorker?.getRegistration();
    await registration?.unregister();
    const prefix = 'lab-r-shell-' + new URL('./', location.href).pathname + ':';
    for (const key of await caches.keys()) if (key.startsWith(prefix)) await caches.delete(key);
  };
  await Promise.race([forget().catch(() => {}), new Promise(resolve => setTimeout(resolve, 1500))]);
  location.replace(target);
})();
