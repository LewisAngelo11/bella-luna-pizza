export const COFFEE_SECONDS = 12;
export function coffeeSeconds(night) {
  return night === 6 ? 10 : COFFEE_SECONDS;
}
export const sipDuration = 2.25;

// Las burbujas resuenan a distintas frecuencias al romperse en la superficie.
function pulse(samples, rate, start, hz, endHz, decay, volume) {
  const first = Math.floor(start * rate);
  const n = Math.min(samples.length - first, Math.ceil(decay * 6 * rate));
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const env = Math.exp(-t / decay);
    phase += 2*Math.PI*(endHz + (hz-endHz)*env)/rate;
    samples[first+i] += volume * Math.sin(phase) * env * Math.min(1,t*1200);
  }
}

// OwlStorm, Drink Sip and Swallow (CC0). Recorte y mezcla para la animación.
// https://freesound.org/people/OwlStorm/sounds/320139/
// KaleidacousticsAudio, Coffee Machine_Espresso.wav (CC0), con fundidos en el flujo.
// https://freesound.org/people/KaleidacousticsAudio/sounds/627650/
export function prepareCoffee(audio) {
  if (!audio.ctx) return;
  audio.coffeeBuffers ??= {};
  audio.coffeeLoads ??= {};
  async function load(kind, file) {
    try {
      const response = await fetch(new URL("../assets/audio/" + file, import.meta.url));
      if (!response.ok) throw new Error(String(response.status));
      const clip = await audio.ctx.decodeAudioData(await response.arrayBuffer());
      audio.coffeeBuffers[kind] = kind === "sip" ? coffeeBuffer(audio.ctx, true, clip) : clip;
    } catch (error) {
      delete audio.coffeeLoads[kind];
      console.warn("Se usará el sonido sintetizado de la cafetera", error);
    }
  }
  return Promise.all([
    audio.coffeeLoads.sip ??= load("sip", "sip.wav"),
    audio.coffeeLoads.pour ??= load("pour", "espresso.mp3"),
  ]);
}

function coffeeBuffer(ctx, sip, clip) {
  const rate = clip?.sampleRate ?? 24000;
  const buffer = ctx.createBuffer(1, rate * (sip ? sipDuration : 6), rate);
  const data = buffer.getChannelData(0);
  const rand = Math.random;
  let low = 0, mid = 0, flutter = 0;
  if (!clip) for (let i = 0; i < data.length; i++) {
    const t = i/rate;
    const white = rand()*2-1;
    mid += .52*(white-mid);
    low += .13*(white-low);
    flutter += .005*(white-flutter);
    const suction = Math.max(0, Math.min(1,(t-.76)*7,(1.42-t)*6));
    const flow = sip ? suction*(.32+flutter*2) : .058+flutter*.24;
    data[i] = (mid-low)*flow;
  }
  if (clip) {
    data.set(clip.getChannelData(0), Math.round(.72*rate));
  } else if (sip) {
    for (let t=.81; t<1.37; t+=.005+rand()*.019) {
      const f = 600+rand()*1800;
      pulse(data,rate,t,f,f*1.55,.008,.08+rand()*.1);
    }
    // Respaldo si la grabación no está disponible.
    pulse(data,rate,1.37,145,405,.058,.34);
    pulse(data,rate,1.46,330,88,.065,.27);
  }
  if (sip) {
    pulse(data,rate,2.12,284,255,.028,.2);
    pulse(data,rate,2.12,1640,1640,.044,.1);
    pulse(data,rate,2.13,2660,2660,.025,.055);
  } else {
    for (let t=.001; t<6; t+=.002+rand()*.012) {
      const f = 340+rand()**2*2800;
      pulse(data,rate,t,f,f*(1.1+rand()*.45),.004+rand()*.014,.025+rand()**3*.16);
    }
    // Fundido circular para evitar chasquidos en cada vuelta.
    for (let i=0; i<240; i++) {
      data[i] *= i/240;
      data[data.length-1-i] *= i/240;
    }
  }
  return buffer;
}

export function syncCoffeeSound(audio, remaining, duration = COFFEE_SECONDS) {
  if (!audio.enabled) return;
  const elapsed = duration - remaining;
  const sip = elapsed < sipDuration;
  const kind = remaining <= 0 ? null : sip ? "sip" : "pour";
  const current = audio.coffeeSound;
  if ((current?.kind ?? null) === kind) return;
  const ctx = audio.ctx;
  const now = ctx.currentTime;
  if (current) {
    current.gain.gain.cancelScheduledValues(now);
    current.gain.gain.setTargetAtTime(0, now, .009);
    current.source.stop(now+.05);
    audio.coffeeSound = null;
  }
  if (!kind) return;
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  audio.coffeeBuffers ??= {};
  source.buffer = audio.coffeeBuffers[kind] ??= coffeeBuffer(ctx, sip);
  const recordedPour = !sip && source.buffer.duration > 40;
  source.loop = !sip && !recordedPour;
  const offset = sip ? elapsed : elapsed-sipDuration;
  gain.gain.value = 0;
  gain.gain.setTargetAtTime(sip ? .88 : recordedPour ? .48 : .28, now, sip ? .01 : .08);
  if (source.loop) {
    // La resonancia sube al quedar menos aire en la taza.
    source.playbackRate.setValueAtTime(.91+.28*offset/(duration-sipDuration), now);
    source.playbackRate.linearRampToValueAtTime(1.19, now+remaining);
  }
  source.connect(gain).connect(audio.sfxGain);
  source.start(now, source.loop ? offset % source.buffer.duration : offset);
  audio.coffeeSound = { kind, source, gain };
}
