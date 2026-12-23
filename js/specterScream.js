import { FIRST_CRY, RECOIL, SECOND_CRY, JUMPSCARE_AUDIO_DURATION } from "./jumpscareTiming.js";

const RATE = 24000;
const LENGTH = Math.round(RATE * JUMPSCARE_AUDIO_DURATION);

function smooth(t, start, end) {
  const x = Math.min(1, Math.max(0, (t - start) / (end - start)));
  return x*x*(3 - 2*x);
}

// Cada reflejo pierde agudos. Los dos canales tienen tiempos distintos,
// mientras la voz directa se mantiene en el centro incluso en mono.
function reflection(length, decay, brightness = .52) {
  const line = new Float32Array(length);
  let cursor = 0, low = 0;
  return input => {
    const delayed = line[cursor];
    low += brightness * (delayed - low);
    line[cursor] = input + low * decay;
    cursor = (cursor + 1) % length;
    return low;
  };
}

function room(a, b, c, d) {
  const early = reflection(a, .46), wall = reflection(b, .55);
  const far = reflection(c, .6), late = reflection(d, .48);
  return input => {
    const near = early(input) + wall(input);
    const tail = far(input + .6*near);
    return .145*near + .17*tail + .14*late(input + .4*near + .55*tail);
  };
}

// Un filtro de paso total dispersa las reflexiones sin destacar una frecuencia.
function diffuser(length) {
  const line = new Float32Array(length);
  let cursor = 0;
  return input => {
    const out = line[cursor] - .65 * input;
    line[cursor] = input + .65 * out;
    cursor = (cursor + 1) % length;
    return out;
  };
}

// Reflexiones largas y apagadas. Los difusores suavizan las repeticiones
// para que el final suene como una habitación grande.
function lateReverb(a, b, c, d, e, f) {
  // Una caída de 60 dB en 4,5 s para los graves, independiente de la
  // longitud de cada retardo. Los agudos se atenúan en cada rebote.
  const long = length => reflection(length, .001 ** (length / (4.5 * RATE)), .72);
  const near = long(a), far = long(b), back = long(c);
  const first = diffuser(d), second = diffuser(e), third = diffuser(f);
  let low = 0;
  return input => {
    low += .23 * (input - low);
    return third(second(first(near(low) + far(low) + back(low))));
  };
}

// La copia grave recibe la mayor parte de la distorsión. La voz central
// conserva la respiración y los quiebres de la interpretación original.
function undertone(voice) {
  let dark = 0;
  return i => {
    const pos = i * .615;
    const k = Math.floor(pos);
    if (k + 1 >= voice.length) return 0;
    const sample = voice[k] + (voice[k+1] - voice[k]) * (pos - k);
    dark += .29 * (sample - dark);
    return Math.tanh(3.4 * dark);
  };
}

export function mixScream(voice, left, right) {
  const shadow = undertone(voice);
  const hallL = room(503, 887, 1543, 2797);
  const hallR = room(631, 1039, 1877, 3163);
  const tailL = lateReverb(1283, 1709, 2333, 419, 251, 113);
  const tailR = lateReverb(1429, 1949, 2551, 463, 293, 149);
  let peak = 0;
  for (let i = 0; i < LENGTH; i++) {
    const t = i / RATE;
    const sample = voice[i] ?? 0;
    const retreat = smooth(t, FIRST_CRY + .09, RECOIL) - smooth(t, RECOIL, SECOND_CRY);
    const gain = (1 - .56*retreat) * (1 - .22*smooth(t, SECOND_CRY + .1, 1.12));
    const close = .82*sample + .18*Math.tanh(2.1*sample);
    const low = shadow(i) * (1 - smooth(t, .81, 1.21));
    const dry = (close + .18*low) * gain;
    const wet = dry + .11*low;
    // La segunda embestida alimenta la cola, que emerge al retirarse la voz.
    const send = (wet + .24*low) * smooth(t, RECOIL, SECOND_CRY);
    const tail = .31 * smooth(t, .81, 1.12);
    const fade = 1 - smooth(t, JUMPSCARE_AUDIO_DURATION - 1, JUMPSCARE_AUDIO_DURATION);
    left[i] = (dry + hallL(wet) + tail*tailL(send)) * fade;
    right[i] = (dry + hallR(wet) + tail*tailR(send)) * fade;
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  }

  // La toma humana tiene más energía en medios que la voz sintética anterior.
  const scale = .72 / Math.max(peak, .001);
  for (let i = 0; i < LENGTH; i++) {
    left[i] *= scale;
    right[i] *= scale;
  }
}

export async function loadScream() {
  // «Horror shrieks woman», AderuMoro (CC0). Toma editada y guardada localmente.
  const response = await fetch(new URL("../assets/audio/scream.wav", import.meta.url));
  if (!response.ok) throw new Error("No se pudo cargar la voz del espectro");
  const decoder = new OfflineAudioContext(1, 1, RATE);
  const source = await decoder.decodeAudioData(await response.arrayBuffer());
  const buffer = decoder.createBuffer(2, LENGTH, RATE);
  mixScream(source.getChannelData(0), buffer.getChannelData(0), buffer.getChannelData(1));
  return buffer;
}
