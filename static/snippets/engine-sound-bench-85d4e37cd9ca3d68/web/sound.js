// The page's end of the sound: starts the audio thread, sends it settings, and keeps its newest state.

const at = (file) => new URL(file, document.baseURI);
const fetched = fetch(at("voice.wasm")).then((r) => {
  if (!r.ok) throw new Error(`voice.wasm: ${r.status}`);
  return r.arrayBuffer();
});
fetched.catch(() => {}); // told again when the sound is opened

export class Sound {
  constructor() {
    this.gone = false;
    this.early = []; // messages from before the thread is there
    this.k = 0;
    this.state = null;
    this.until = 0; // audio clock at the end of that state
    this.skew = null; // page clock minus audio clock at the speaker, ms
    // a little spare time, as on the Mac: 25 ms
    // a page may have opened one in its own click already
    this.ctx = globalThis.readyContext ?? new AudioContext({ latencyHint: 0.025 });
    globalThis.readyContext = null;
    this.ctx.resume();
    // phones pause the sound for a call; the next touch brings it back
    this.wake = () => this.ctx.state !== "running" && this.ctx.state !== "closed" && this.ctx.resume();
    addEventListener("pointerup", this.wake);
    this.open().catch((e) => {
      console.error(e);
      this.gone = true;
    });
  }
  async open() {
    const [code] = await Promise.all([fetched, this.ctx.audioWorklet.addModule(at("voice.js"))]);
    const node = new AudioWorkletNode(this.ctx, "voice", {
      numberOfInputs: 0,
      outputChannelCount: [2],
      processorOptions: { code },
    });
    node.onprocessorerror = () => (this.gone = true);
    node.port.onmessage = ({ data }) => ([this.until, this.state] = data);
    node.connect(this.ctx.destination);
    this.port = node.port;
    for (const m of this.early) this.port.postMessage(m);
    this.early = [];
  }
  post(m) {
    if (this.port) this.port.postMessage(m);
    else this.early.push(m);
  }
  set(settings) {
    this.post(settings.slice()); // a copy: the original lies in the page's own memory
  }
  slow(k) {
    if (k !== this.k) this.post((this.k = k));
  }
  take() {
    const s = this.state;
    this.state = null;
    return s ?? undefined;
  }
  due() {
    const now = performance.now();
    const c = this.ctx;
    const t = c.getOutputTimestamp?.();
    // what is at the speaker now; without that, what is being made now plus the delay the browser admits to
    const skew =
      t?.contextTime > 0
        ? t.performanceTime - t.contextTime * 1000
        : now - (c.currentTime - (c.outputLatency || c.baseLatency || 0)) * 1000;
    // the browser's clock readings jitter by a few ms, so follow them slowly, but follow a new device at once
    if (this.skew === null || Math.abs(skew - this.skew) > 60) this.skew = skew;
    else this.skew += (skew - this.skew) * 0.05;
    return this.until * 1000 + this.skew - now;
  }
  going() {
    return this.until > 0;
  }
  lost() {
    return this.gone;
  }
  close() {
    removeEventListener("pointerup", this.wake);
    if (this.ctx.state !== "closed") this.ctx.close();
  }
}
