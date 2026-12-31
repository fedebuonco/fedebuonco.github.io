// Runs in the browser's audio thread: plays the engine (voice.wasm) and reports its state 30 times a second.

const BLOCK = 128;

registerProcessor(
  "voice",
  class extends AudioWorkletProcessor {
    constructor({ processorOptions }) {
      super();
      this.x = new WebAssembly.Instance(new WebAssembly.Module(processorOptions.code), {}).exports;
      this.v = this.x.voice_new(sampleRate);
      this.since = 0;
      this.port.onmessage = ({ data }) => {
        if (typeof data === "number") return this.x.voice_slow(this.v, data);
        const p = this.x.voice_letter(this.v, data.length);
        new Uint8Array(this.x.memory.buffer).set(data, p);
        if (!this.x.voice_set(this.v)) throw new Error("the settings could not be read");
      };
    }
    process(_, [out]) {
      const n = out[0].length;
      for (let i = 0; i + BLOCK <= n; i += BLOCK) {
        const p = this.x.voice_fill(this.v) / 4;
        const heap = new Float32Array(this.x.memory.buffer);
        out[0].set(heap.subarray(p, p + BLOCK), i);
        out[1]?.set(heap.subarray(p + BLOCK, p + 2 * BLOCK), i);
      }
      this.since += n;
      if (this.since > sampleRate / 30) {
        this.since = 0;
        const size = this.x.voice_state(this.v);
        if (size) {
          const p = this.x.voice_letter(this.v, size);
          const state = new Uint8Array(this.x.memory.buffer).slice(p, p + size);
          this.port.postMessage([(currentFrame + n) / sampleRate, state], [state.buffer]);
        }
      }
      return true;
    }
  },
);
