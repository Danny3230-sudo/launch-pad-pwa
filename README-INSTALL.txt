Launch Pad PWA for Android
==========================

Credit: Danny Liu

Files in this folder are a complete installable PWA:

- index.html
- styles.css
- app.js
- manifest.webmanifest
- service-worker.js
- icons/icon-192.png
- icons/icon-512.png

Android install notes
---------------------

1. Upload this folder to an HTTPS web host such as GitHub Pages, Netlify, Vercel, or your own HTTPS server.
2. Open the HTTPS URL in Chrome on your Android phone.
3. Use Chrome's Install app / Add to Home screen action.
4. Pair a Bluetooth speaker or headphones in Android Settings to send the drum audio over Bluetooth.

The app also includes an optional Bluetooth button for BLE note-event messages using the Nordic UART service. Browser PWAs cannot directly stream raw audio over Web Bluetooth; Android routes the Web Audio output to whichever media device is selected by the operating system.

Local testing
-------------

Run a local static server from this folder, then open the local URL on the same computer:

python -m http.server 8080

For Android installation, use HTTPS hosting. Service workers and full PWA install behavior require a secure context.
