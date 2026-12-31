
const s = () => globalThis.engineShow ?? {};
export const asked = () => !!globalThis.engineShow;
export const place = () => s().place ?? 0;
export const shot = () => s().shot ?? 0;
export const loud = () => !!s().loud;
export const calm = () => !!s().calm;
export const tell = (rpm, limit, level) => s().tell?.(rpm, limit, level);
export const touch = () => matchMedia('(pointer: coarse)').matches;
export const detail = () => { const d = new URLSearchParams(location.search).get('detail'); return d === null ? -1 : d | 0; };
