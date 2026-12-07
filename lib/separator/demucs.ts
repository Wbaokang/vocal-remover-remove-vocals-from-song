// HTDemucs source separation in the browser, on onnxruntime-web (WebGPU when
// the device has it, threaded WASM otherwise). The DSP, padding, overlap
// weighting and output handling are a faithful port of timcsy/demucs-web
// (MIT License, (c) 2024) so the pinned htdemucs_embedded.onnx behaves here
// exactly as it does in the reference implementation.
//
// The four demucs stems come back as the product's two deliverables: Karaoke
// (drums+bass+other summed, i.e. the mix without the vocal) and Acapella (the
// vocal stem).

import { istft, reflectPad, stft } from "./dsp";

export const SAMPLE_RATE = 44100;
const FFT_SIZE = 4096;
const HOP_SIZE = 1024;
const TRAINING_SAMPLES = 343980;
const MODEL_SPEC_BINS = FFT_SIZE / 2; // 2048
const MODEL_SPEC_FRAMES = 336;
const OVERLAP = 0.25;
const STRIDE = Math.floor(TRAINING_SAMPLES * (1 - OVERLAP)); // 257985
const CH_SPEC = MODEL_SPEC_BINS * MODEL_SPEC_FRAMES;

export type StemPair = { left: Float32Array; right: Float32Array };
export type SeparationResult = { karaoke: StemPair; acapella: StemPair };

/** Waveform + complex-spectrogram inputs for one segment, exactly as the
 * HTDemucs ONNX export expects them (port of prepareModelInput). */
export function prepareModelInput(
  leftChannel: Float32Array,
  rightChannel: Float32Array,
): { waveform: Float32Array; magSpec: Float32Array } {
  const paddedLeft = new Float32Array(TRAINING_SAMPLES);
  const paddedRight = new Float32Array(TRAINING_SAMPLES);
  const copyLen = Math.min(leftChannel.length, TRAINING_SAMPLES);
  paddedLeft.set(leftChannel.subarray(0, copyLen));
  paddedRight.set(rightChannel.subarray(0, copyLen));

  const le = Math.ceil(TRAINING_SAMPLES / HOP_SIZE);
  const pad = Math.floor(HOP_SIZE / 2) * 3;
  const padRight = pad + le * HOP_SIZE - TRAINING_SAMPLES;
  const centerPad = FFT_SIZE / 2;

  const centeredLeft = reflectPad(reflectPad(paddedLeft, pad, padRight), centerPad, centerPad);
  const centeredRight = reflectPad(reflectPad(paddedRight, pad, padRight), centerPad, centerPad);

  const stftLeft = stft(centeredLeft, FFT_SIZE, HOP_SIZE);
  const stftRight = stft(centeredRight, FFT_SIZE, HOP_SIZE);

  const magSpec = new Float32Array(4 * CH_SPEC);
  const frameOffset = 2;
  for (let f = 0; f < MODEL_SPEC_FRAMES; f++) {
    const srcFrame = f + frameOffset;
    for (let b = 0; b < MODEL_SPEC_BINS; b++) {
      const srcIdx = srcFrame * stftLeft.numBins + b;
      const dstIdx = b * MODEL_SPEC_FRAMES + f;
      magSpec[0 * CH_SPEC + dstIdx] = stftLeft.real[srcIdx];
      magSpec[1 * CH_SPEC + dstIdx] = stftLeft.imag[srcIdx];
      magSpec[2 * CH_SPEC + dstIdx] = stftRight.real[srcIdx];
      magSpec[3 * CH_SPEC + dstIdx] = stftRight.imag[srcIdx];
    }
  }

  const waveform = new Float32Array(2 * TRAINING_SAMPLES);
  waveform.set(paddedLeft, 0);
  waveform.set(paddedRight, TRAINING_SAMPLES);
  return { waveform, magSpec };
}

/** Complex spectrogram (raw model layout, tracks pre-summed) back to one
 * stereo waveform: port of standaloneIspec with its frame/bin padding. */
export function specToWaveform(
  leftReal: Float32Array,
  leftImag: Float32Array,
  rightReal: Float32Array,
  rightImag: Float32Array,
  targetLength: number,
): StemPair {
  const paddedBins = MODEL_SPEC_BINS + 1;
  const paddedFrames = MODEL_SPEC_FRAMES + 4;
  const padChannel = (real: Float32Array, imag: Float32Array) => {
    const pr = new Float32Array(paddedFrames * paddedBins);
    const pi = new Float32Array(paddedFrames * paddedBins);
    for (let f = 0; f < MODEL_SPEC_FRAMES; f++) {
      for (let b = 0; b < MODEL_SPEC_BINS; b++) {
        const srcIdx = b * MODEL_SPEC_FRAMES + f;
        const dstIdx = (f + 2) * paddedBins + b;
        pr[dstIdx] = real[srcIdx];
        pi[dstIdx] = imag[srcIdx];
      }
    }
    return { real: pr, imag: pi };
  };
  const padL = padChannel(leftReal, leftImag);
  const padR = padChannel(rightReal, rightImag);
  const centerPad = FFT_SIZE / 2;
  const pad = Math.floor(HOP_SIZE / 2) * 3;
  const istftLength = (paddedFrames - 1) * HOP_SIZE + FFT_SIZE;
  const leftOut = istft(padL.real, padL.imag, paddedFrames, paddedBins, FFT_SIZE, HOP_SIZE, istftLength);
  const rightOut = istft(padR.real, padR.imag, paddedFrames, paddedBins, FFT_SIZE, HOP_SIZE, istftLength);
  const offset = centerPad + pad;
  return { left: leftOut.slice(offset, offset + targetLength), right: rightOut.slice(offset, offset + targetLength) };
}

/** The slice of the onnxruntime-web Tensor surface this module relies on. */
type TensorLike = {
  data: Float32Array | Uint8Array | Int32Array | BigInt64Array;
  dims: readonly number[];
  dispose?: () => Promise<void>;
};

export class SeparationCancelled extends Error {
  constructor() {
    super("separation cancelled");
    this.name = "SeparationCancelled";
  }
}

type OrtModule = typeof import("onnxruntime-web");

export class DemucsSeparator {
  private session: import("onnxruntime-web").InferenceSession | null = null;
  private ort: OrtModule | null = null;
  private usingWebGpu = false;
  /** onnxruntime-web refuses concurrent run() calls on one session; queue them. */
  private runQueue: Promise<unknown> = Promise.resolve();

  private enqueue<T>(job: () => Promise<T>): Promise<T> {
    const next = this.runQueue.then(job, job);
    this.runQueue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  get backend(): "webgpu" | "wasm" | null {
    if (!this.session) return null;
    return this.usingWebGpu ? "webgpu" : "wasm";
  }

  async load(modelBytes: Uint8Array, opts: { webgpu: boolean; threads: number }): Promise<void> {
    if (this.session) return;
    const ort = await import("onnxruntime-web");
    ort.env.wasm.wasmPaths = "/runtime/ort/";
    if (typeof crossOriginIsolated !== "undefined" && crossOriginIsolated) {
      ort.env.wasm.numThreads = Math.max(1, opts.threads);
    }
    const create = async (providers: string[]) => {
      try {
        return await ort.InferenceSession.create(modelBytes, {
          executionProviders: providers as never,
        } as never);
      } catch (error) {
        // A failed create can leave a partially-initialised session behind;
        // free it so a rebuilt session always starts from a clean slate.
        this.session = null;
        throw error;
      }
    };
    try {
      this.session = await create(opts.webgpu ? ["webgpu"] : ["wasm"]);
      this.usingWebGpu = opts.webgpu;
    } catch (error) {
      if (!opts.webgpu) throw error;
      // A device that reports WebGPU but refuses this graph still gets a result.
      this.session = await create(["wasm"]);
      this.usingWebGpu = false;
    }
    this.ort = ort;
  }

  /** Separate one stereo 44.1 kHz signal into Karaoke and Acapella.
   * onSegment(done, total) reports overlap-add progress per segment. */
  async separate(
    left: Float32Array,
    right: Float32Array,
    onSegment?: (done: number, total: number) => void,
    isCancelled?: () => boolean,
  ): Promise<SeparationResult> {
    if (!this.session || !this.ort) throw new Error("model not loaded");
    const session = this.session;
    const ort = this.ort;
    const totalSamples = Math.max(left.length, right.length, 1);

    const karaoke: StemPair = { left: new Float32Array(totalSamples), right: new Float32Array(totalSamples) };
    const acapella: StemPair = { left: new Float32Array(totalSamples), right: new Float32Array(totalSamples) };
    const weights = new Float32Array(totalSamples);
    const numSegments = Math.max(1, Math.ceil(totalSamples / STRIDE));

    let segmentIndex = 0;
    for (let start = 0; start < totalSamples; start += STRIDE) {
      if (isCancelled?.()) throw new SeparationCancelled();
      const segmentLength = Math.min(TRAINING_SAMPLES, totalSamples - start);
      const input = prepareModelInput(left.subarray(start, start + segmentLength), right.subarray(start, start + segmentLength));
      const waveTensor = new ort.Tensor("float32", input.waveform, [1, 2, TRAINING_SAMPLES]);
      const specTensor = new ort.Tensor("float32", input.magSpec, [1, 4, MODEL_SPEC_BINS, MODEL_SPEC_FRAMES]);
      const disposables: TensorLike[] = [waveTensor as unknown as TensorLike, specTensor as unknown as TensorLike];
      try {
        // The pinned htdemucs_embedded.onnx declares its inputs as `input`
        // (waveform [1,2,343980]) and `x` (spectrogram [1,4,2048,336]); map by
        // name, falling back to declaration order for a re-exported graph.
        const names = session.inputNames;
        const waveName = names.includes("input") ? "input" : names[0];
        const specName = names.includes("x") ? "x" : (names.find((n) => n !== waveName) ?? names[1]);
        const feeds: Record<string, unknown> = { [waveName]: waveTensor, [specName]: specTensor };
        const results = (await this.enqueue(() => session.run(feeds as never))) as unknown as Record<string, TensorLike>;
        let timeTensor: TensorLike | null = null;
        let freqTensor: TensorLike | null = null;
        for (const name of session.outputNames) {
          const out = results[name];
          if (!out) continue;
          if (out.dims.length === 4 && out.dims[2] === 2) timeTensor = out;
          else if (out.dims.length === 5 && out.dims[2] === 4) freqTensor = out;
        }
        if (!timeTensor || !freqTensor) throw new Error("unexpected model outputs");
        disposables.push(timeTensor, freqTensor);
        const timeData = timeTensor.data as Float32Array; // [track][ch][sample]
        const freqData = freqTensor.data as Float32Array; // [track][ch][bin][frame]

        const segTimeK = { left: new Float32Array(segmentLength), right: new Float32Array(segmentLength) };
        const segTimeV = { left: new Float32Array(segmentLength), right: new Float32Array(segmentLength) };
        for (let i = 0; i < segmentLength; i++) {
          let kl = 0;
          let kr = 0;
          for (let t = 0; t < 3; t++) {
            const base = t * 2 * TRAINING_SAMPLES;
            kl += timeData[base + i];
            kr += timeData[base + TRAINING_SAMPLES + i];
          }
          const vb = 3 * 2 * TRAINING_SAMPLES;
          segTimeK.left[i] = kl;
          segTimeK.right[i] = kr;
          segTimeV.left[i] = timeData[vb + i];
          segTimeV.right[i] = timeData[vb + TRAINING_SAMPLES + i];
        }

        const sumSpecChannels = (fromTrack: number, toTrack: number): Float32Array[] => {
          const out = [new Float32Array(CH_SPEC), new Float32Array(CH_SPEC), new Float32Array(CH_SPEC), new Float32Array(CH_SPEC)];
          for (let t = fromTrack; t < toTrack; t++) {
            const trackBase = t * 4 * CH_SPEC;
            for (let ch = 0; ch < 4; ch++) {
              const base = trackBase + ch * CH_SPEC;
              const dst = out[ch];
              for (let i = 0; i < CH_SPEC; i++) dst[i] += freqData[base + i];
            }
          }
          return out;
        };
        const kSpec = sumSpecChannels(0, 3);
        const vSpec = sumSpecChannels(3, 4);
        const segFreqK = specToWaveform(kSpec[0], kSpec[1], kSpec[2], kSpec[3], segmentLength);
        const segFreqV = specToWaveform(vSpec[0], vSpec[1], vSpec[2], vSpec[3], segmentLength);

        // Trapezoid overlap window over half a stride each side (reference
        // weighting), normalized by the accumulated weights below.
        const halfStride = STRIDE * 0.5;
        for (let i = 0; i < segmentLength; i++) {
          const fadeIn = Math.min(i / halfStride, 1);
          const fadeOut = Math.min((segmentLength - i) / halfStride, 1);
          const w = Math.min(fadeIn, fadeOut);
          const at = start + i;
          karaoke.left[at] += (segTimeK.left[i] + segFreqK.left[i]) * w;
          karaoke.right[at] += (segTimeK.right[i] + segFreqK.right[i]) * w;
          acapella.left[at] += (segTimeV.left[i] + segFreqV.left[i]) * w;
          acapella.right[at] += (segTimeV.right[i] + segFreqV.right[i]) * w;
          weights[at] += w;
        }
      } finally {
        for (const t of disposables) {
          try {
            await t.dispose?.();
          } catch {
            /* already released */
          }
        }
      }
      segmentIndex += 1;
      onSegment?.(segmentIndex, numSegments);
      // Yield so the page keeps painting progress between segments.
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    for (let i = 0; i < totalSamples; i++) {
      const w = weights[i];
      if (w > 1e-8) {
        karaoke.left[i] /= w;
        karaoke.right[i] /= w;
        acapella.left[i] /= w;
        acapella.right[i] /= w;
      }
    }
    return { karaoke, acapella };
  }

  async dispose(): Promise<void> {
    const session = this.session;
    this.session = null;
    this.ort = null;
    if (session) await session.release();
  }
}
