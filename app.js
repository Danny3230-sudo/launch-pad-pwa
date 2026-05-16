const grid = document.querySelector("#padGrid");
const audioStatus = document.querySelector("#audioStatus");
const loopStatus = document.querySelector("#loopStatus");
const btStatus = document.querySelector("#btStatus");
const btToggle = document.querySelector("#btToggle");
const playToggle = document.querySelector("#playToggle");
const recordToggle = document.querySelector("#recordToggle");
const clearLoop = document.querySelector("#clearLoop");
const tempo = document.querySelector("#tempo");
const tempoValue = document.querySelector("#tempoValue");
const beatLane = [...document.querySelectorAll("#beatLane span")];
const installButton = document.querySelector("#installButton");

const UART_SERVICE = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
const UART_RX = "6e400002-b5a3-f393-e0a9-e50e24dcca9e";

const colorSet = {
  red: "#ff2d55",
  orange: "#ff8a1f",
  amber: "#ffc533",
  yellow: "#f7f148",
  green: "#35ff79",
  teal: "#18ffd4",
  cyan: "#37e6ff",
  blue: "#1284ff",
  violet: "#7c5cff",
  purple: "#a755ff",
  pink: "#ff4fd8",
  white: "#eaf9ff"
};

const banks = {
  drums: [
    ["Kick", "kick", "blue"], ["Kick 2", "kickDeep", "cyan"], ["Snare", "snare", "red"], ["Clap", "clap", "pink"], ["CHat", "hatClosed", "yellow"], ["OHat", "hatOpen", "amber"], ["Tom L", "tomLow", "orange"], ["Tom H", "tomHigh", "green"],
    ["Sub", "sub", "blue"], ["Rim", "rim", "violet"], ["Snap", "snap", "pink"], ["Crash", "crash", "white"], ["Ride", "ride", "teal"], ["Clave", "clave", "yellow"], ["Cow", "cowbell", "orange"], ["Shaker", "shaker", "green"]
  ],
  club: [
    ["Punch", "kick", "blue"], ["Boom", "kickDeep", "cyan"], ["Wire", "snare", "red"], ["Laser", "laser", "violet"], ["Tick", "hatClosed", "yellow"], ["Air", "hatOpen", "teal"], ["Drop", "drop", "purple"], ["Rise", "rise", "white"],
    ["Bite", "rim", "pink"], ["Zap", "zap", "blue"], ["Noise", "noiseHit", "white"], ["Impact", "impact", "orange"], ["Click", "clave", "cyan"], ["Metal", "cowbell", "amber"], ["Fizz", "shaker", "green"], ["Sweep", "sweep", "purple"]
  ],
  bass: [
    ["C", "bassC", "blue"], ["D", "bassD", "cyan"], ["E", "bassE", "teal"], ["F", "bassF", "green"], ["G", "bassG", "yellow"], ["A", "bassA", "orange"], ["Bb", "bassBb", "pink"], ["C2", "bassC2", "violet"],
    ["Oct C", "subC", "blue"], ["Oct D", "subD", "cyan"], ["Oct E", "subE", "teal"], ["Oct F", "subF", "green"], ["Oct G", "subG", "yellow"], ["Oct A", "subA", "orange"], ["Oct Bb", "subBb", "pink"], ["Oct C2", "subC2", "violet"]
  ],
  fx: [
    ["Rise", "rise", "white"], ["Drop", "drop", "purple"], ["Laser", "laser", "violet"], ["Zap", "zap", "blue"], ["Sweep", "sweep", "cyan"], ["Noise", "noiseHit", "white"], ["Impact", "impact", "orange"], ["Crash", "crash", "yellow"],
    ["Ping", "ping", "teal"], ["Glass", "glass", "cyan"], ["Spark", "spark", "white"], ["Gate", "gate", "green"], ["Bit", "bit", "pink"], ["Chord", "chord", "blue"], ["Tone", "tone", "violet"], ["Stop", "stop", "red"]
  ]
};

const shortNames = {
  kick: "K",
  kickDeep: "KB",
  snare: "SN",
  clap: "CP",
  hatClosed: "CH",
  hatOpen: "OH",
  tomLow: "TL",
  tomHigh: "TH",
  sub: "SB",
  rim: "RM",
  snap: "SP",
  crash: "CX",
  ride: "RD",
  clave: "CV",
  cowbell: "CB",
  shaker: "SK",
  laser: "LZ",
  drop: "DR",
  rise: "RI",
  zap: "ZP",
  noiseHit: "NZ",
  impact: "IMP",
  sweep: "SW",
  ping: "PG",
  glass: "GL",
  spark: "SR",
  gate: "GT",
  bit: "BIT",
  chord: "CD",
  tone: "TN",
  stop: "ST",
  bassC: "C",
  bassD: "D",
  bassE: "E",
  bassF: "F",
  bassG: "G",
  bassA: "A",
  bassBb: "Bb",
  bassC2: "C2",
  subC: "C-1",
  subD: "D-1",
  subE: "E-1",
  subF: "F-1",
  subG: "G-1",
  subA: "A-1",
  subBb: "Bb-1",
  subC2: "C1"
};

let selectedBank = "drums";
let audioContext;
let master;
let compressor;
let noiseBuffer;
let deferredInstallPrompt;
let recordEnabled = false;
let loopPlaying = false;
let loopStartedAt = 0;
let loopEvents = [];
let schedulerId;
let lastScheduledBeat = -1;
let bluetoothCharacteristic;

function buildPads() {
  grid.innerHTML = "";
  const bank = banks[selectedBank];
  const expanded = Array.from({ length: 64 }, (_, index) => {
    const sound = bank[index % bank.length];
    const octave = Math.floor(index / bank.length);
    return {
      label: octave ? `${shortNames[sound[1]] || sound[0]}${octave + 1}` : shortNames[sound[1]] || sound[0],
      type: sound[1],
      color: sound[2],
      index
    };
  });

  expanded.forEach((pad) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pad";
    button.dataset.sound = pad.type;
    button.dataset.index = String(pad.index);
    button.dataset.label = pad.label;
    button.style.setProperty("--pad-color", colorSet[pad.color]);
    button.innerHTML = `<span>${pad.label}</span>`;
    button.addEventListener("pointerdown", (event) => onPadDown(event, button));
    button.addEventListener("pointermove", (event) => {
      const rect = button.getBoundingClientRect();
      button.style.setProperty("--x", `${event.clientX - rect.left}px`);
      button.style.setProperty("--y", `${event.clientY - rect.top}px`);
    });
    grid.append(button);
  });
}

function getAudio() {
  if (!audioContext) {
    audioContext = new AudioContext({ latencyHint: "interactive" });
    compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 22;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.16;

    master = audioContext.createGain();
    master.gain.value = 0.88;
    compressor.connect(master).connect(audioContext.destination);
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }

  audioStatus.textContent = "Audio armed";
  return audioContext;
}

function makeNoise() {
  const ctx = getAudio();
  if (noiseBuffer) return noiseBuffer;

  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

function envGain(ctx, destination, start, peak, attack, decay) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);
  gain.connect(destination);
  return gain;
}

function oscHit(type, freq, endFreq, duration, velocity, wave = "sine") {
  const ctx = getAudio();
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = envGain(ctx, compressor, now, 0.9 * velocity, 0.004, duration);

  osc.type = wave;
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  osc.connect(gain);
  osc.start(now);
  osc.stop(now + duration + 0.05);
}

function noiseHit(duration, velocity, filterType, frequency, q = 0.8, peak = 0.7) {
  const ctx = getAudio();
  const now = ctx.currentTime;
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = envGain(ctx, compressor, now, peak * velocity, 0.002, duration);

  source.buffer = makeNoise();
  filter.type = filterType;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  source.connect(filter).connect(gain);
  source.start(now);
  source.stop(now + duration + 0.05);
}

function tone(freq, duration, velocity, wave = "triangle") {
  oscHit("tone", freq, Math.max(22, freq * 0.92), duration, velocity, wave);
}

function triggerSound(type, velocity = 0.9) {
  const bassMap = {
    bassC: 65.41, bassD: 73.42, bassE: 82.41, bassF: 87.31, bassG: 98, bassA: 110, bassBb: 116.54, bassC2: 130.81,
    subC: 32.7, subD: 36.71, subE: 41.2, subF: 43.65, subG: 49, subA: 55, subBb: 58.27, subC2: 65.41
  };

  if (bassMap[type]) {
    tone(bassMap[type], 0.42, velocity, "sawtooth");
    return;
  }

  switch (type) {
    case "kick":
      oscHit(type, 142, 47, 0.31, velocity);
      noiseHit(0.045, velocity * 0.45, "lowpass", 520, 0.6, 0.35);
      break;
    case "kickDeep":
      oscHit(type, 96, 34, 0.48, velocity);
      break;
    case "snare":
      tone(184, 0.12, velocity * 0.35, "triangle");
      noiseHit(0.18, velocity, "bandpass", 1850, 0.86, 0.64);
      break;
    case "clap":
      [0, 0.018, 0.036].forEach((delay) => {
        setTimeout(() => noiseHit(0.09, velocity, "bandpass", 1480, 0.7, 0.52), delay * 1000);
      });
      break;
    case "hatClosed":
      noiseHit(0.055, velocity, "highpass", 7400, 0.55, 0.36);
      break;
    case "hatOpen":
      noiseHit(0.32, velocity, "highpass", 6100, 0.48, 0.42);
      break;
    case "tomLow":
      oscHit(type, 155, 92, 0.32, velocity, "triangle");
      break;
    case "tomHigh":
      oscHit(type, 260, 146, 0.24, velocity, "triangle");
      break;
    case "sub":
      oscHit(type, 62, 42, 0.64, velocity, "sine");
      break;
    case "rim":
      tone(740, 0.06, velocity, "square");
      noiseHit(0.035, velocity * 0.28, "bandpass", 3400, 1.6, 0.3);
      break;
    case "snap":
      noiseHit(0.085, velocity, "bandpass", 2600, 0.9, 0.42);
      break;
    case "crash":
      noiseHit(0.78, velocity, "highpass", 4400, 0.42, 0.5);
      break;
    case "ride":
      tone(920, 0.5, velocity * 0.26, "square");
      noiseHit(0.28, velocity * 0.45, "highpass", 5200, 1.2, 0.34);
      break;
    case "clave":
      tone(1180, 0.085, velocity, "square");
      break;
    case "cowbell":
      tone(560, 0.15, velocity * 0.55, "square");
      tone(845, 0.13, velocity * 0.45, "square");
      break;
    case "shaker":
      noiseHit(0.1, velocity, "highpass", 8100, 0.4, 0.28);
      break;
    case "laser":
      oscHit(type, 880, 120, 0.35, velocity, "sawtooth");
      break;
    case "drop":
      oscHit(type, 210, 36, 0.72, velocity, "sine");
      break;
    case "rise":
      rise(velocity);
      break;
    case "zap":
      oscHit(type, 1320, 160, 0.12, velocity, "square");
      break;
    case "noiseHit":
      noiseHit(0.2, velocity, "bandpass", 1100, 0.5, 0.55);
      break;
    case "impact":
      oscHit(type, 118, 41, 0.58, velocity, "sine");
      noiseHit(0.28, velocity, "lowpass", 420, 0.8, 0.5);
      break;
    case "sweep":
      sweep(velocity);
      break;
    case "ping":
      tone(1320, 0.22, velocity, "sine");
      break;
    case "glass":
      tone(1568, 0.18, velocity, "triangle");
      tone(2093, 0.12, velocity * 0.5, "sine");
      break;
    case "spark":
      tone(2489, 0.08, velocity, "sine");
      noiseHit(0.04, velocity * 0.45, "highpass", 9000, 0.7, 0.24);
      break;
    case "gate":
      tone(220, 0.08, velocity, "square");
      break;
    case "bit":
      tone(440, 0.09, velocity, "sawtooth");
      tone(554.37, 0.06, velocity * 0.45, "square");
      break;
    case "chord":
      [261.63, 329.63, 392].forEach((freq) => tone(freq, 0.38, velocity * 0.42, "triangle"));
      break;
    case "stop":
      if (master) {
        master.gain.cancelScheduledValues(getAudio().currentTime);
        master.gain.setValueAtTime(master.gain.value, getAudio().currentTime);
        master.gain.exponentialRampToValueAtTime(0.001, getAudio().currentTime + 0.08);
        master.gain.exponentialRampToValueAtTime(0.88, getAudio().currentTime + 0.18);
      }
      break;
    default:
      tone(440, 0.16, velocity);
  }
}

function rise(velocity) {
  const ctx = getAudio();
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = envGain(ctx, compressor, now, 0.42 * velocity, 0.03, 0.68);

  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(160, now);
  osc.frequency.exponentialRampToValueAtTime(1320, now + 0.64);
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(420, now);
  filter.frequency.exponentialRampToValueAtTime(6400, now + 0.64);
  osc.connect(filter).connect(gain);
  osc.start(now);
  osc.stop(now + 0.75);
}

function sweep(velocity) {
  const ctx = getAudio();
  const now = ctx.currentTime;
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = envGain(ctx, compressor, now, 0.4 * velocity, 0.02, 0.44);

  source.buffer = makeNoise();
  filter.type = "bandpass";
  filter.Q.value = 1.1;
  filter.frequency.setValueAtTime(6600, now);
  filter.frequency.exponentialRampToValueAtTime(460, now + 0.4);
  source.connect(filter).connect(gain);
  source.start(now);
  source.stop(now + 0.5);
}

function onPadDown(event, button) {
  event.preventDefault();
  button.setPointerCapture?.(event.pointerId);
  const rect = button.getBoundingClientRect();
  const y = Math.min(Math.max(event.clientY - rect.top, 0), rect.height);
  const velocity = 0.35 + (1 - y / rect.height) * 0.65;
  const pad = {
    sound: button.dataset.sound,
    index: Number(button.dataset.index),
    label: button.dataset.label,
    velocity
  };

  button.style.setProperty("--x", `${event.clientX - rect.left}px`);
  button.style.setProperty("--y", `${event.clientY - rect.top}px`);
  triggerPad(pad, button);
}

function triggerPad(pad, button = getPadButton(pad.index)) {
  getAudio();
  triggerSound(pad.sound, pad.velocity);
  flashPad(button);
  recordPad(pad);
  sendBluetoothPad(pad);
}

function flashPad(button) {
  if (!button) return;
  button.classList.add("is-playing");
  window.setTimeout(() => button.classList.remove("is-playing"), 120);
}

function getPadButton(index) {
  return grid.querySelector(`[data-index="${index}"]`);
}

function recordPad(pad) {
  if (!recordEnabled) return;
  const duration = getLoopDuration();
  const at = ((performance.now() - loopStartedAt) % duration + duration) % duration;
  loopEvents.push({ ...pad, at });
  loopEvents.sort((a, b) => a.at - b.at);
  updateLoopStatus();
}

function getLoopDuration() {
  return (60_000 / Number(tempo.value)) * 16;
}

function startLoop() {
  loopPlaying = true;
  playToggle.setAttribute("aria-pressed", "true");
  loopStartedAt = performance.now();
  lastScheduledBeat = -1;
  schedulerId = window.setInterval(runScheduler, 24);
  runScheduler();
}

function stopLoop() {
  loopPlaying = false;
  playToggle.setAttribute("aria-pressed", "false");
  window.clearInterval(schedulerId);
  beatLane.forEach((beat) => beat.classList.remove("is-current"));
}

function runScheduler() {
  const duration = getLoopDuration();
  const now = performance.now();
  const position = (now - loopStartedAt) % duration;
  const beat = Math.floor(position / (duration / 16));

  if (beat !== lastScheduledBeat) {
    beatLane.forEach((node, index) => node.classList.toggle("is-current", index === beat));
    lastScheduledBeat = beat;
  }

  for (const event of loopEvents) {
    const age = position - event.at;
    const wrappedAge = age < 0 ? age + duration : age;
    if (wrappedAge >= 0 && wrappedAge < 28) {
      const key = `${event.index}:${Math.floor((now - loopStartedAt) / duration)}:${Math.round(event.at)}`;
      if (event._lastKey !== key) {
        event._lastKey = key;
        triggerSound(event.sound, event.velocity);
        flashPad(getPadButton(event.index));
        sendBluetoothPad(event);
      }
    }
  }
}

function updateLoopStatus() {
  if (!loopEvents.length) {
    loopStatus.textContent = "Loop empty";
    return;
  }
  loopStatus.textContent = `${loopEvents.length} event${loopEvents.length === 1 ? "" : "s"} in loop`;
}

async function connectBluetooth() {
  if (!navigator.bluetooth) {
    btStatus.textContent = "Bluetooth notes unsupported here";
    return;
  }

  try {
    btStatus.textContent = "Bluetooth scanning";
    const device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: [UART_SERVICE]
    });
    device.addEventListener("gattserverdisconnected", () => {
      bluetoothCharacteristic = null;
      btStatus.textContent = "Bluetooth notes disconnected";
      btToggle.setAttribute("aria-pressed", "false");
    });

    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(UART_SERVICE);
    bluetoothCharacteristic = await service.getCharacteristic(UART_RX);
    btToggle.setAttribute("aria-pressed", "true");
    btStatus.textContent = `Bluetooth notes: ${device.name || "connected"}`;
  } catch (error) {
    bluetoothCharacteristic = null;
    btToggle.setAttribute("aria-pressed", "false");
    btStatus.textContent = "Bluetooth audio: Android output";
  }
}

async function sendBluetoothPad(pad) {
  if (!bluetoothCharacteristic) return;
  const payload = JSON.stringify({
    pad: pad.index,
    sound: pad.sound,
    velocity: Number(pad.velocity.toFixed(2))
  });

  try {
    await bluetoothCharacteristic.writeValue(new TextEncoder().encode(`${payload}\n`));
  } catch (error) {
    bluetoothCharacteristic = null;
    btToggle.setAttribute("aria-pressed", "false");
    btStatus.textContent = "Bluetooth notes disconnected";
  }
}

document.querySelectorAll(".bank-button").forEach((button) => {
  button.addEventListener("click", () => {
    selectedBank = button.dataset.bank;
    document.querySelectorAll(".bank-button").forEach((item) => {
      item.classList.toggle("is-active", item === button);
    });
    buildPads();
  });
});

playToggle.addEventListener("click", () => {
  getAudio();
  if (loopPlaying) {
    stopLoop();
  } else {
    startLoop();
  }
});

recordToggle.addEventListener("click", () => {
  getAudio();
  if (!loopPlaying) startLoop();
  recordEnabled = !recordEnabled;
  recordToggle.setAttribute("aria-pressed", String(recordEnabled));
});

clearLoop.addEventListener("click", () => {
  loopEvents = [];
  updateLoopStatus();
});

tempo.addEventListener("input", () => {
  tempoValue.value = tempo.value;
  tempoValue.textContent = tempo.value;
});

btToggle.addEventListener("click", connectBluetooth);

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  installButton.hidden = false;
});

installButton.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installButton.hidden = true;
});

window.addEventListener("appinstalled", () => {
  installButton.hidden = true;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("service-worker.js");
  });
}

buildPads();
