import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { OrderVoice, greetings, createGreetingPicker } from "../js/orderVoice.js";
import { CUSTOMERS, ANOMALIES } from "../js/rules.js";
import { resolvePreviewCustomer } from "../js/devPreview.js";

const calls = [];
globalThis.fetch = async url => {
  const data = await readFile(url);
  assert.ok(data.length > 1000);
  calls.push(url.pathname);
  return { ok: true, arrayBuffer: () => data };
};
let playing;
const voice = new OrderVoice({
  init() {}, resume() {}, enabled: true,
  ctx: {
    currentTime: 0,
    decodeAudioData: data => ({
      sampleRate: 24000, getChannelData: () => new Float32Array(2400).fill(.15), data,
    }),
    createBufferSource: () => ({
      connect() {}, start() { playing = this; }, stop() { this.stopped = true; },
    }),
  },
});
const pick = createGreetingPicker();
const history = new Map();
let last;
for (let i=0; i<1000; i++) {
  const id = CUSTOMERS[Math.floor(i/3) % CUSTOMERS.length].id;
  const phrase = pick(id);
  const recent = history.get(id) || [];
  assert.ok(greetings.includes(phrase) && phrase !== last && !recent.includes(phrase));
  history.set(id,[phrase,...recent.slice(0,1)]);
  last = phrase;
}

let count = 0;
for (const {id} of CUSTOMERS) {
  for (const phrase of greetings) {
    voice.pick = () => phrase;
    for (const event of [null, ...ANOMALIES]) {
      if (event?.onlyCustomer && event.onlyCustomer !== id) continue;
      const customer = resolvePreviewCustomer(id,event?.id);
      const speech = {};
      const old = playing;
      await voice.play(customer.id,speech,() => assert.fail("Fallo de voz"));
      old?.onended();
      if (old) assert.ok(old.stopped);
      assert.ok(speech.greeting && !speech.waiting);
      assert.equal(speech.greeting.phrase,phrase);
      assert.ok(speech.greeting.curve.some(n => n > 0));
      assert.equal(playing.buffer.data, (await voice.load(id,phrase)).buffer.data);
      const key = phrase === "hey" ? id : id+"-"+phrase;
      assert.ok(calls.at(-1).endsWith("/" + key + ".mp3"));
      count++;
    }
  }
}
assert.equal(calls.length, CUSTOMERS.length*greetings.length);
assert.equal(new Set(calls).size,calls.length);
playing.onended();
assert.equal(voice.current,null);
const pending = voice.play("nurse",{});
voice.stop();
await pending;
assert.equal(voice.current,null);
console.log(count,"saludos correctos ·",calls.length,"audios · reutilización y cancelación correctas");
