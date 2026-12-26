/* Local, dependency-free shading for a single visible surface.
   Coordinates: x right, y down, z toward viewer. Samples are unitless.
   Returns raw sRGB bytes. No external resources, page layout or animation. */
function silkSurface(width, height, sample, options = {}) {
  if (![width, height].every(n => Number.isInteger(n) && n > 0) ||
      width * height > 4194304) throw RangeError('Invalid or oversized surface');
  if (typeof sample !== 'function') throw TypeError('Expected normal sampler');
  const { color = '#b6b7b8', light = [-.6, -.7, .65],
          roughness = .45, metalness = .7, grain = .01 } = options;
  if (!/^#[\da-f]{6}$/i.test(color) || ![roughness, metalness, grain].every(
      k => Number.isFinite(k) && k >= 0 && k <= 1)) throw RangeError('Invalid material');
  function unit(v) {
    if (!Array.isArray(v) || v.length !== 3 || !v.every(Number.isFinite))
      throw TypeError('Expected [x,y,z]');
    const d = Math.hypot(...v);
    if (!d || !Number.isFinite(d)) throw RangeError('Invalid direction');
    return v.map(n => n / d);
  }
  const L = unit(light);
  if (L[2] <= 0) throw RangeError('Use a front-facing light');
  const H = unit([L[0], L[1], L[2] + 1]);
  const base = color.slice(1).match(/../g).map(c => {
    const v = parseInt(c,16) / 255;
    return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  });
  const data = new Uint8ClampedArray(width * height * 4);
  const gloss = 2 + 120 * (1 - roughness) ** 3;
  let seed = 37291;
  for (let j = 0; j < height; ++j) for (let i = 0; i < width; ++i) {
    const k = 4 * (j * width + i);
    const n = sample((i + .5) / width, (j + .5) / height);
    if (n == null) continue;
    const [x,y,z] = unit(n);
    if (z < 0) continue;
    const nl = Math.max(0, x*L[0] + y*L[1] + z*L[2]);
    const nh = Math.max(0, x*H[0] + y*H[1] + z*H[2]);
    const spec = nl * nh ** gloss * (1 - .8 * roughness);
    const rim = (1-z) ** 5;
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const noise = grain * (seed / 4294967296 - .5);
    for (let c = 0; c < 3; ++c) {
      const b = base[c], f = .04*(1-metalness) + b*metalness;
      const v = b*(.23 + .85*nl*(1-.55*metalness)) +
        (f + (1-f)*rim) * (spec + .36*metalness*(.5-.5*y));
      const srgb = v <= .0031308 ? 12.92*v : 1.055*v**(1/2.4)-.055;
      data[k+c] = 255*(srgb + noise);
    }
    data[k+3] = 255;
  }
  return data;
}
if (typeof module !== 'undefined' && module.exports) module.exports = silkSurface;
