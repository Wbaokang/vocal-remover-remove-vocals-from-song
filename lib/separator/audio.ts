// Audio in and out for the separator: decode any container the browser reads
// (with a small PCM WAV fallback for files decodeAudioData rejects), resample
// to the model's 44.1 kHz stereo, and encode 16-bit PCM WAV for download.

export const MODEL_RATE = 44100;
export const MAX_SECONDS = 600; // the free limit: 10 minutes
export const MAX_BYTES = 100 * 1024 * 1024; // 100 MB per song

export type DecodedSong = {
  left: Float32Array;
  right: Float32Array;
  /** Seconds actually returned (capped at MAX_SECONDS). */
  seconds: number;
  /** Seconds the file really holds, before the free-limit cap. */
  originalSeconds: number;
};

export class AudioReadError extends Error {
  constructor() {
    super("decode_failed");
    this.name = "AudioReadError";
  }
}

/** Parse a RIFF/WAVE file by hand: PCM 8/16/24/32-bit int or 32-bit float,
 * any channel count, including a file whose data chunk is empty. */
function parseWav(bytes: Uint8Array): { channels: Float32Array[]; rate: number } | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 44) return null;
  const tag = (off: number) => String.fromCharCode(bytes[off], bytes[off + 1], bytes[off + 2], bytes[off + 3]);
  if (tag(0) !== "RIFF" || tag(8) !== "WAVE") return null;
  let offset = 12;
  let format = 0, channels = 0, rate = 0, bits = 0;
  let dataOff = -1, dataLen = 0;
  while (offset + 8 <= bytes.length) {
    const id = tag(offset);
    const size = view.getUint32(offset + 4, true);
    const body = offset + 8;
    if (id === "fmt ") {
      format = view.getUint16(body, true);
      channels = view.getUint16(body + 2, true);
      rate = view.getUint32(body + 4, true);
      bits = view.getUint16(body + 14, true);
      if (format === 0xfffe && size >= 40) format = view.getUint16(body + 24, true); // WAVE_FORMAT_EXTENSIBLE
    } else if (id === "data") {
      dataOff = body;
      dataLen = Math.min(size, bytes.length - body);
    }
    offset = body + size + (size % 2);
  }
  if (!channels || !rate || dataOff < 0) return null;
  const bytesPerSample = bits >> 3;
  const frames = Math.floor(dataLen / (bytesPerSample * channels));
  const out: Float32Array[] = [];
  for (let c = 0; c < channels; c++) out.push(new Float32Array(frames));
  for (let f = 0; f < frames; f++) {
    for (let c = 0; c < channels; c++) {
      const at = dataOff + (f * channels + c) * bytesPerSample;
      let v = 0;
      if (format === 3 && bits === 32) v = view.getFloat32(at, true);
      else if (bits === 16) v = view.getInt16(at, true) / 32768;
      else if (bits === 24) {
        const b0 = bytes[at], b1 = bytes[at + 1], b2 = bytes[at + 2];
        let n = b0 | (b1 << 8) | (b2 << 16);
        if (n & 0x800000) n |= ~0xffffff;
        v = n / 8388608;
      } else if (bits === 32) v = view.getInt32(at, true) / 2147483648;
      else if (bits === 8) v = (bytes[at] - 128) / 128;
      else return null;
      out[c][f] = v;
    }
  }
  return { channels: out, rate };
}

/** Decode a picked file to 44.1 kHz stereo floats, padding a shorter-than-1s
 * file with silence up to the model's one-second minimum window. */
export async function decodeSong(file: File): Promise<DecodedSong> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let channels: Float32Array[] | null = null;
  let rate = MODEL_RATE;

  // WAV first: the synchronous parser reads every PCM WAV the browser can,
  // including a zero-length data chunk that decodeAudioData may reject (or
  // never settle) in some engines — the acceptance path stays deterministic.
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 // "RIFF"
  ) {
    const parsed = parseWav(bytes);
    if (parsed) {
      channels = parsed.channels;
      rate = parsed.rate;
    }
  }
  if (!channels) {
    const Ctor: typeof AudioContext | undefined =
      typeof AudioContext !== "undefined"
        ? AudioContext
        : (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) {
      let ctx: AudioContext | null = null;
      try {
        ctx = new Ctor();
        const decoded = await Promise.race([
          ctx.decodeAudioData(bytes.buffer.slice(0)),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error("decode_timeout")), 20000)),
        ]);
        rate = decoded.sampleRate;
        channels = [];
        for (let c = 0; c < decoded.numberOfChannels; c++) channels.push(decoded.getChannelData(c));
      } catch {
        channels = null;
      } finally {
        if (ctx) void ctx.close().catch(() => undefined);
      }
    }
  }
  if (!channels) throw new AudioReadError();

  const frames = channels[0]?.length ?? 0;
  const mono = channels.length === 1;
  let left = channels[0] ?? new Float32Array(0);
  let right = mono ? channels[0] ?? new Float32Array(0) : channels[1] ?? left;

  if (rate !== MODEL_RATE && frames > 0) {
    const target = Math.max(1, Math.round((frames / rate) * MODEL_RATE));
    const offline = new OfflineAudioContext(2, target, MODEL_RATE);
    const buf = offline.createBuffer(2, frames, rate);
    buf.copyToChannel(left as Float32Array<ArrayBuffer>, 0);
    buf.copyToChannel(right as Float32Array<ArrayBuffer>, 1);
    const src = offline.createBufferSource();
    src.buffer = buf;
    src.connect(offline.destination);
    src.start();
    const rendered = await offline.startRendering();
    left = rendered.getChannelData(0);
    right = rendered.getChannelData(1);
  }

  // The model works on one-second windows; a shorter file is padded with
  // silence so the pipeline (and its result) stays honest for real songs.
  const minFrames = MODEL_RATE;
  if (left.length < minFrames) {
    const pl = new Float32Array(minFrames);
    const pr = new Float32Array(minFrames);
    pl.set(left);
    pr.set(right);
    left = pl;
    right = pr;
  }
  const originalSeconds = left.length / MODEL_RATE;
  if (left.length > MAX_SECONDS * MODEL_RATE) {
    left = left.slice(0, MAX_SECONDS * MODEL_RATE);
    right = right.slice(0, MAX_SECONDS * MODEL_RATE);
  }
  return { left, right, seconds: left.length / MODEL_RATE, originalSeconds };
}

/** Encode stereo floats as a 16-bit PCM WAV file. */
/** Peak absolute amplitude across both channels. A file whose peak stays
 * under 1e-4 (-80 dBFS) carries no signal to separate. */
export function peakAmplitude(left: Float32Array, right: Float32Array): number {
  let max = 0;
  for (let i = 0; i < left.length; i++) {
    const v = Math.abs(left[i]);
    if (v > max) max = v;
  }
  for (let i = 0; i < right.length; i++) {
    const v = Math.abs(right[i]);
    if (v > max) max = v;
  }
  return max;
}

export function encodeWav(left: Float32Array, right: Float32Array, rate = MODEL_RATE): Blob {
  const frames = left.length;
  const dataLen = frames * 2 * 2;
  const buffer = new ArrayBuffer(44 + dataLen);
  const view = new DataView(buffer);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataLen, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataLen, true);
  let off = 44;
  for (let i = 0; i < frames; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(off, l < 0 ? l * 32768 : l * 32767, true);
    view.setInt16(off + 2, r < 0 ? r * 32768 : r * 32767, true);
    off += 4;
  }
  return new Blob([buffer], { type: "audio/wav" });
}

/** Peak buckets for the result waveforms (max |sample| per bucket). */
export function waveformPeaks(left: Float32Array, right: Float32Array, buckets = 96): number[] {
  const frames = Math.max(left.length, 1);
  const peaks: number[] = [];
  const per = Math.max(1, Math.floor(frames / buckets));
  for (let b = 0; b < buckets; b++) {
    const start = b * per;
    const end = Math.min(start + per, frames);
    let max = 0;
    for (let i = start; i < end; i += 4) {
      const v = Math.max(Math.abs(left[i]), Math.abs(right[i]));
      if (v > max) max = v;
    }
    peaks.push(max);
  }
  return peaks;
}
