export const greetings = ["hey", "hi", "hello", "evening", "how"];

// No repetir la última frase del local ni las dos últimas de esa persona.
// Se elige por separado del pedido y de las anomalías.
export function createGreetingPicker(random = Math.random) {
  const recent = new Map();
  let last;
  return id => {
    const history = recent.get(id) || [];
    const options = greetings.filter(key => key !== last && !history.includes(key));
    last = options[Math.floor(random()*options.length)];
    recent.set(id, [last, ...history.slice(0,1)]);
    return last;
  };
}

// Instante de la consonante entre ambas vocales en cada toma (segundos).
const transitions = {
  nurse: .285, courier: .215, headphones: .35, couple: .38, suit: .39,
  braids: .27, hood: .38, apron: .32, pearls: .435, tourist: .43,
};

// Se analiza una sola vez cada toma. La apertura depende del audio y la
// forma de los labios sigue las vocales propias de cada saludo.
function mouthCurve(buffer, phrase, transition) {
  const data = buffer.getChannelData(0);
  const step = Math.round(buffer.sampleRate / 60);
  const curve = new Float32Array(Math.ceil(data.length / step) + 1);
  const rounding = new Float32Array(curve.length);
  const glide = (t, a, b) => Math.max(0, Math.min(1, (t-a)/(b-a)));
  for (let i = 1; i < curve.length - 1; i++) {
    const start = (i-1)*step;
    const end = Math.min(data.length, start + 3*step);
    let power = 0;
    for (let j = start; j < end; j++) power += data[j]*data[j];
    const t = i/60;
    const progress = i/(curve.length-1);
    let open = Math.min(.94, Math.sqrt(power / (end-start))*4.25);
    if (phrase === "hey") {
      // La «th» sigue sonando aunque la mandíbula esté casi cerrada.
      const distance = (t-transition)/.053;
      open *= 1 - .85*Math.exp(-distance*distance);
      rounding[i] = -.32 + .8*glide(t,transition,transition+.22);
    } else if (phrase === "hi") {
      rounding[i] = -.45*glide(progress,.24,.7);
    } else if (phrase === "hello") {
      rounding[i] = .95*glide(progress,.3,.65);
    } else if (phrase === "evening") {
      rounding[i] = .66 - glide(progress,.15,.4);
    } else {
      rounding[i] = .48*glide(progress,.05,.24) - .6*glide(progress,.24,.42)
        + 1.1*glide(progress,.55,.82);
    }
    curve[i] = open;
  }
  return { curve, rounding };
}

export class OrderVoice {
  constructor(audio) {
    this.audio = audio;
    this.clips = new Map();
    this.pick = createGreetingPicker();
  }

  load(id, phrase) {
    const key = phrase === "hey" ? id : id + "-" + phrase;
    if (!this.clips.has(key)) {
      const url = new URL(`../assets/audio/greetings/${key}.mp3`, import.meta.url);
      const clip = fetch(url).then(response => {
        if (!response.ok) throw new Error(String(response.status));
        return response.arrayBuffer();
      }).then(data => this.audio.ctx.decodeAudioData(data))
        .then(buffer => ({ buffer, ...mouthCurve(buffer, phrase, transitions[id]) }))
        .catch(error => {
          this.clips.delete(key);
          throw error;
        });
      this.clips.set(key, clip);
    }
    return this.clips.get(key);
  }

  stop() {
    if (!this.current) return;
    const { speech, source, timeout } = this.current;
    clearTimeout(timeout);
    this.current = null;
    speech.waiting = false;
    speech.greeting = null;
    source?.stop();
  }

  async play(id, speech, onUnavailable) {
    this.stop();
    const visit = this.current = { speech };
    speech.waiting = true;
    // Una descarga lenta o el bloqueo del audio no deben congelar el pedido.
    visit.timeout = setTimeout(() => {
      if (this.current !== visit) return;
      this.stop();
      onUnavailable?.();
    }, 2500);
    const { audio } = this;
    try {
      await audio.init();
      if (visit !== this.current) return;
      audio.resume();
      const phrase = this.pick(id);
      const { buffer, curve, rounding } = await this.load(id, phrase);
      if (visit !== this.current) return;
      if (!audio.enabled || audio.ctx.state === "closed") return this.stop();
      const source = audio.ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(audio.sfxGain);
      source.onended = () => {
        if (visit !== this.current) return;
        clearTimeout(visit.timeout);
        this.current = null;
        speech.greeting = null;
      };
      const start = audio.ctx.currentTime;
      source.start(start);
      visit.source = source;
      speech.waiting = false;
      speech.greeting = { clock: audio.ctx, start, curve, rounding, phrase };
    } catch (error) {
      if (visit !== this.current) return;
      this.stop();
      console.warn("No se pudo reproducir el saludo", error);
      onUnavailable?.();
    }
  }
}
