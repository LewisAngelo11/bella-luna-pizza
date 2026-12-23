import { JUMPSCARE_IMPACT, FIRST_CRY, RECOIL, SECOND_CRY, BITE_CONTACT, SCREAM_DURATION, JUMPSCARE_AUDIO_DURATION } from "./jumpscareTiming.js";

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

// El remate toma la voz del mismo grito y la abre en dos registros graves.
function endingGrowl(voice, start) {
  const sampleAt = pos => {
    const index = Math.floor(pos);
    const current = voice[index] ?? 0;
    return current + ((voice[index + 1] ?? 0) - current) * (pos - index);
  };
  let low = 0;
  return i => {
    const offset = i - start;
    const main = sampleAt(start + .61*offset);
    const deep = sampleAt(start + .44*offset);
    low += .23 * (.76*main + .24*deep - low);
    return .48 * Math.tanh(3.6*low) + .79*low;
  };
}

// El golpe del mostrador y la vibración de los marcos acompañan las embestidas.
function roomImpact() {
  let seed = 2591, low = 0, body = 0;
  const knock = t => t < 0 ? 0 :
    Math.exp(-24*t) * (.13*Math.sin(2*Math.PI*81*t) + .075*Math.sin(2*Math.PI*137*t));
  const rattle = t => t < 0 ? 0 :
    smooth(t, 0, .006) * Math.exp(-14*t) * (.7 + .3*Math.cos(2*Math.PI*27*t));

  return t => {
    if (t >= 1.25) return 0;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    low += .075 * (noise - low);
    body += .36 * (noise - body);
    const knocks = 1.24*knock(t - JUMPSCARE_IMPACT) + .62*knock(t - SECOND_CRY);
    const windows = 1.26*rattle(t - .11) + .64*rattle(t - .186) + .52*rattle(t - SECOND_CRY - .06);
    return (knocks + .38*(body - low)*windows) * (1 - smooth(t, 1.05, 1.25));
  };
}

// El contacto seco va seguido de pequeños crujidos cada vez más apagados.
// Se mezcla una vez en la misma pista para seguir el reloj de la mandíbula.
function mixBite(left, right, ceiling) {
  const start = Math.round(BITE_CONTACT * RATE);
  const bite = new Float32Array(Math.round(.36 * RATE));
  let seed = 817;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function crunch(at, frequency, decay, gain) {
    const from = Math.round(at * RATE);
    const end = Math.min(bite.length, from + Math.ceil(7 * decay * RATE));
    let phase = 0, filtered = 0;
    for (let i = from; i < end; i++) {
      const t = (i - from) / RATE;
      const envelope = Math.exp(-t / decay);
      phase += 2*Math.PI * frequency * (.55 + .45*envelope) / RATE;
      filtered += Math.min(.88, frequency / 1900) * (2*random() - 1 - filtered);
      bite[i] += gain * envelope * (.46*Math.sin(phase) + filtered);
    }
  }
  crunch(0, 2130, .006, .45);
  crunch(.003, 157, .038, .43);
  crunch(.011, 870, .012, .32);
  crunch(.036, 436, .021, .27);
  crunch(.078, 635, .013, .21);
  crunch(.104, 264, .023, .17);
  // Chasquidos húmedos e irregulares al cerrarse la boca.
  for (let j = 0; j < 46; j++) {
    const at = .012 + .25*random()**2;
    crunch(at, 320 + random()*1220, .003 + .009*random(), .17*(1 - at*2.7));
  }
  for (let i = 0; i < bite.length; i++) {
    const k = start + i;
    const sound = .55 * Math.tanh(bite[i]);
    left[k] += sound * (1 - Math.abs(left[k])/ceiling);
    right[k] += sound * (1 - Math.abs(right[k])/ceiling);
  }
}

export function mixScream(voice, left, right) {
  const shadow = undertone(voice);
  const endingStart = 2.64;
  const growl = endingGrowl(voice, Math.round(endingStart * RATE));
  const hallL = room(503, 887, 1543, 2797);
  const hallR = room(631, 1039, 1877, 3163);
  const raspL = reflection(347, 0, .46);
  const raspR = reflection(727, 0, .46);
  const tailL = lateReverb(1283, 1709, 2333, 419, 251, 113);
  const tailR = lateReverb(1429, 1949, 2551, 463, 293, 149);
  const directAdjustment = new Float32Array(LENGTH);
  const introTrim = Math.round(.15 * RATE);
  let peak = 0, presence = 0, body = 0, bass = 0;
  for (let i = 0; i < LENGTH; i++) {
    const t = i / RATE;
    // Entrar en la parte audible de la voz y empalmar antes del segundo ataque.
    const splice = smooth(t, .16, FIRST_CRY);
    const sample = (voice[i + introTrim] ?? 0) * (1 - splice) + (voice[i] ?? 0) * splice;
    const retreat = smooth(t, FIRST_CRY + .09, RECOIL) - smooth(t, RECOIL, SECOND_CRY);
    const gain = (1 - .56*retreat) * (1 - .22*smooth(t, SECOND_CRY + .1, 1.12));
    // La distorsión paralela realza los quiebres de la voz durante la embestida.
    presence += .43 * (sample - presence);
    body += .11 * (sample - body);
    bass += .075 * (body - bass);
    const lunge = smooth(t, RECOIL, SECOND_CRY) * (1 - .78*smooth(t, SECOND_CRY + .10, 1.45));
    const rasp = Math.tanh(6 * (presence - body)) * lunge;
    const close = .82*sample + .18*Math.tanh(2.1*sample) + .28*rasp;
    const low = shadow(i) * (1 - smooth(t, .81, 1.21));
    // Retirar la voz humana antes de su último quiebre y dejar que el remate
    // grave se desvanezca en el mismo espacio.
    const ending = smooth(t, endingStart, 2.94);
    const growlVoice = ending > 0 && t < SCREAM_DURATION ? growl(i) : 0;
    const growlFade = 1 - smooth(t, 3.36, SCREAM_DURATION - .06);
    const growlMix = growlVoice * ending * growlFade;
    const voiceMix = (close + .34*bass + .23*low) * (1 - ending) + growlMix;
    const distance = smooth(t, 1.35, SCREAM_DURATION);
    const dry = voiceMix * gain * (1 - .62*distance);
    // Comprimir la entrada de la segunda embestida a 24 ms.
    const attack = smooth(t, SECOND_CRY - .024, SECOND_CRY);
    const beforeStrike = smooth(t, RECOIL, SECOND_CRY - .024) * (1 - attack);
    const impact = attack * (1 - smooth(t, SECOND_CRY + .055, SECOND_CRY + .22));
    const wet = dry * (1 - .20*ending) + .11*low;
    const reflectionSend = rasp * (1 - .62*distance);
    // La segunda embestida alimenta la cola, que emerge al retirarse la voz.
    const send = (wet + .24*low + .24*growlMix) * smooth(t, RECOIL, SECOND_CRY);
    const tail = .39 * smooth(t, .81, 1.12);
    const fade = smooth(t, 0, .007) * (1 - smooth(t, SCREAM_DURATION, JUMPSCARE_AUDIO_DURATION));
    // Reforzar el primer ataque sin enviar el aumento de volumen al eco.
    const firstImpact = 1 - smooth(t, FIRST_CRY, RECOIL);
    directAdjustment[i] = dry * (.21*firstImpact + .17*impact - .26*beforeStrike) * fade;
    left[i] = (dry + hallL(wet) + .18*raspL(reflectionSend) + tail*tailL(send)) * fade;
    right[i] = (dry + hallR(wet) + .18*raspR(reflectionSend) + tail*tailR(send)) * fade;
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  }

  // Mantener la normalización de la mezcla y limitar solo el ajuste directo.
  const ceiling = .72;
  const scale = ceiling / Math.max(peak, .001);
  const impact = roomImpact();
  const impactReflection = reflection(997, .27, .48);
  for (let i = 0; i < LENGTH; i++) {
    const l = left[i] * scale;
    const r = right[i] * scale;
    const adjustment = directAdjustment[i] * scale;
    const headroom = adjustment >= 0 ? ceiling - Math.max(l, r) : ceiling + Math.min(l, r);
    const bounded = headroom > 0 ? headroom * Math.tanh(adjustment / headroom) : 0;
    const voiceL = l + bounded;
    const voiceR = r + bounded;
    const background = impact(i / RATE);
    const bounced = impactReflection(background) * (1 - smooth(i / RATE, 1.25, 1.6));
    // Mezclar el entorno en el margen disponible sin renormalizar el grito.
    left[i] = voiceL + (.82*background + .24*bounced) * (1 - Math.abs(voiceL)/ceiling);
    right[i] = voiceR + (.50*background + .64*bounced) * (1 - Math.abs(voiceR)/ceiling);
  }
  mixBite(left, right, ceiling);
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
