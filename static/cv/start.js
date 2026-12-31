// Loads the engine into the page's canvas. Used by both pages.

// The graphics library asks for a limit that newer browsers no longer know, and they refuse the whole request
const adapter = globalThis.GPUAdapter?.prototype;
if (adapter) {
  const ask = adapter.requestDevice;
  adapter.requestDevice = function (want = {}) {
    const limits = Object.entries(want.requiredLimits ?? {}).filter(([k]) => k in this.limits);
    return ask.call(this, { ...want, requiredLimits: Object.fromEntries(limits) });
  };
}

export async function start() {
  const { default: init } = await import("./bench.js");
  await init();
}
