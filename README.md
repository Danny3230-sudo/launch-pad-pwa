# Launch Pad PWA

Credit: Danny Liu

Launch Pad is an installable Android PWA drum app inspired by the feel of a Novation Launchpad. It has a dark cyan/electric-blue glow theme, 64 touch pads, locally synthesized Web Audio drums, loop recording, BPM control, offline caching, and Bluetooth-aware output controls.

## Install On Android

1. Open the published HTTPS URL in Chrome on Android.
2. Pair a Bluetooth speaker or headphones in Android Settings if you want wireless audio output.
3. Use Chrome's **Install app** or **Add to Home screen** action.
4. Tap any pad once to arm audio.

Browser PWAs cannot directly stream raw audio through Web Bluetooth. Android routes this app's Web Audio output to the selected system media device, including paired Bluetooth speakers and headphones. The app's Bluetooth button is for optional BLE note-event messages to Nordic UART-compatible devices.

## Local Preview

```sh
node dev-server.cjs
```

Then open `http://127.0.0.1:8080`.
