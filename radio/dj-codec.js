// SBD1 is independent stereo IMA ADPCM at 48 kHz. A block always spans two
// seconds. Four magic bytes precede two little-endian predictor/index states.
// One byte per frame stores the left channel low and the right channel high.
export const RATE = 48000, FRAMES = RATE * 2, BYTES = FRAMES + 12;
const STEPS = [
  7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,
  80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,
  494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,
  2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,
  8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,
  27086,29794,32767
];
const ADJUST = [-1,-1,-1,-1,2,4,6,8];
const bound = x => Math.max(-32768, Math.min(32767, x));
const pcm = x => Number.isFinite(x) ? bound(Math.round(x * 32768)) : 0;
const next = (idx,code) => Math.min(88, Math.max(0, idx + ADJUST[code & 7]));
function delta(step,code) {
  const d = (step >> 3) + ((code & 4) ? step : 0) +
    ((code & 2) ? step >> 1 : 0) + ((code & 1) ? step >> 2 : 0);
  return code & 8 ? -d : d;
}
function encodeChannel(input, bytes, channel) {
  // Seed the step size from the signal to avoid a ramp at segment joins.
  let idx = 0, sum = 0;
  for (let i=1;i<=128;i++) sum += Math.abs(pcm(input[i]) - pcm(input[i-1]));
  while (idx < 88 && STEPS[idx] < sum/128) idx++;
  const first = pcm(input[0]);
  let value = first + (first < 0 ? 1 : -1) * (STEPS[idx] >> 3);
  const pos = 4 + 4*channel;
  bytes[pos] = value & 255;
  bytes[pos+1] = (value >> 8) & 255;
  bytes[pos+2] = idx;
  for (let i=0;i<FRAMES;i++) {
    const step = STEPS[idx];
    let diff = pcm(input[i]) - value;
    let code = diff < 0 ? 8 : 0;
    diff = Math.abs(diff);
    if (diff >= step) { code |= 4; diff -= step; }
    if (diff >= (step >> 1)) { code |= 2; diff -= step >> 1; }
    if (diff >= (step >> 2)) code |= 1;
    bytes[i+12] |= code << (channel*4);
    value = bound(value + delta(step,code));
    idx = next(idx,code);
  }
}
export function encode(left,right=left) {
  if (left?.length !== FRAMES || right?.length !== FRAMES) throw Error('A stereo block must contain 96,000 frames.');
  const bytes = new Uint8Array(BYTES);
  bytes.set([83,66,68,49]);
  encodeChannel(left,bytes,0);
  encodeChannel(right,bytes,1);
  return bytes;
}
export function decode(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== BYTES ||
      bytes[0]!==83 || bytes[1]!==66 || bytes[2]!==68 || bytes[3]!==49 ||
      bytes[6]>88 || bytes[10]>88 || bytes[7]!==0 || bytes[11]!==0)
    throw Error('Invalid DJ audio block.');
  const channels = [new Float32Array(FRAMES),new Float32Array(FRAMES)];
  for (let ch=0;ch<2;ch++) {
    const out = channels[ch], pos = 4 + 4*ch;
    let value = (bytes[pos] | (bytes[pos+1] << 8)) << 16 >> 16;
    let idx = bytes[pos+2];
    for (let i=0;i<FRAMES;i++) {
      const code = (bytes[12+i] >> (4*ch)) & 15;
      value = bound(value + delta(STEPS[idx],code));
      idx = next(idx,code);
      out[i] = value / 32768;
    }
  }
  return channels;
}
