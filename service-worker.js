const CACHE_NAME = 'salla-dashboard-v1';
const urlsToCache = [
  '/',
  './manifest.json',
  'https://cdn.tailwindcss.com',
  'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css'
];

// Install event - cache static assets
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('Opened cache');
        return cache.addAll(urlsToCache);
      })
  );
});

// Fetch event - implement better caching strategies
self.addEventListener('fetch', event => {
  const request = event.request;
  
  // For API requests, use network-first strategy
  if (request.url.includes('/api/') || request.url.includes('/auth/')) {
    event.respondWith(
      fetch(request)
        .then(response => {
          // Clone the response as it can only be used once
          const responseClone = response.clone();
          
          // Cache the response for future use
          caches.open(CACHE_NAME)
            .then(cache => {
              cache.put(request, responseClone);
            });
            
          return response;
        })
        .catch(() => {
          // If network fails, try to get from cache
          return caches.match(request);
        })
    );
    return;
  }
  
  // For static assets, use cache-first strategy
  if (request.url.includes('/static/') || 
      request.url.includes('cdn.tailwindcss.com') ||
      request.url.includes('fonts.googleapis.com') ||
      request.url.includes('cdnjs.cloudflare.com')) {
    event.respondWith(
      caches.match(request)
        .then(response => {
          // Return cached version or fetch from network and cache it
          return response || fetch(request).then(fetchResponse => {
            return caches.open(CACHE_NAME).then(cache => {
              cache.put(request, fetchResponse.clone());
              return fetchResponse;
            });
          });
        })
    );
    return;
  }
  
  // For all other requests, try network first, then cache
  event.respondWith(
    fetch(request)
      .catch(() => caches.match(request))
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', event => {
  const cacheWhitelist = [CACHE_NAME];
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (!cacheWhitelist.includes(cacheName)) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});