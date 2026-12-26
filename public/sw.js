// Qaaraan Pay service worker. It lets phones install the app.
// It keeps nothing: no page, money or chat is stored on the phone, so every screen comes fresh
// from the server each time. Push notifications (part 2 of the phone app plan) will be added here.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
