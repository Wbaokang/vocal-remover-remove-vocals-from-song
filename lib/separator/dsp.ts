// DSP primitives for the in-browser Demucs separation: FFT, STFT, inverse
// STFT and reflection padding. A faithful TypeScript port of src/fft.js from
// timcsy/demucs-web (MIT License, Copyright (c) 2024 timcsy), kept
// line-for-line so the scaling (1/sqrt(n) forward, sqrt(n) inverse), the
// frame-major layout and the padding match the HTDemucs ONNX export exactly.

const fftTwiddles = new Map<number, { real: Float32Array; imag: Float32Array }>();
const ifftTwiddles = new Map<number, { real: Float32Array; imag: Float32Array }>();

function getFFTTwiddles(n: number) {
  let t = fftTwiddles.get(n);
  if (!t) {
    const real = new Float32Array(n / 2);
    const imag = new Float32Array(n / 2);
    for (let k = 0; k < n / 2; k++) {
      const angle = (-2 * Math.PI * k) / n;
      real[k] = Math.cos(angle);
      imag[k] = Math.sin(angle);
    }
    t = { real, imag };
    fftTwiddles.set(n, t);
  }
  return t;
}

function getIFFTTwiddles(n: number) {
  let t = ifftTwiddles.get(n);
  if (!t) {
    const real = new Float32Array(n / 2);
    const imag = new Float32Array(n / 2);
    for (let k = 0; k < n / 2; k++) {
      const angle = (2 * Math.PI * k) / n;
      real[k] = Math.cos(angle);
      imag[k] = Math.sin(angle);
    }
    t = { real, imag };
    ifftTwiddles.set(n, t);
  }
  return t;
}

/** Periodic Hann window (torch's hann_window(periodic=True)). */
export function getHannWindow(size: number): Float32Array {
  const window = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    window[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / size));
  }
  return window;
}

function bitReverse(n: number, bits: number): number {
  let result = 0;
  for (let i = 0; i < bits; i++) {
    result = (result << 1) | (n & 1);
    n >>= 1;
  }
  return result;
}

/** In-place radix-2 Cooley-Tukey FFT; realIn is consumed into realOut. */
export function fft(realOut: Float32Array, imagOut: Float32Array, realIn: Float32Array, n: number): void {
  const levels = Math.log2(n);
  const { real: twiddleReal, imag: twiddleImag } = getFFTTwiddles(n);

  for (let i = 0; i < n; i++) {
    const rev = bitReverse(i, levels);
    realOut[rev] = realIn[i];
    imagOut[rev] = 0;
  }

  for (let size = 2; size <= n; size *= 2) {
    const halfSize = size / 2;
    const step = n / size;
    for (let i = 0; i < n; i += size) {
      for (let j = 0; j < halfSize; j++) {
        const twiddleIdx = j * step;
        const tReal = twiddleReal[twiddleIdx] * realOut[i + j + halfSize] - twiddleImag[twiddleIdx] * imagOut[i + j + halfSize];
        const tImag = twiddleReal[twiddleIdx] * imagOut[i + j + halfSize] + twiddleImag[twiddleIdx] * realOut[i + j + halfSize];
        realOut[i + j + halfSize] = realOut[i + j] - tReal;
        imagOut[i + j + halfSize] = imagOut[i + j] - tImag;
        realOut[i + j] += tReal;
        imagOut[i + j] += tImag;
      }
    }
  }
}

/** Inverse FFT (no windowing, no 1/n beyond the twiddle convention here). */
export function ifft(
  realOut: Float32Array,
  imagOut: Float32Array,
  realIn: Float32Array,
  imagIn: Float32Array,
  n: number,
): void {
  const levels = Math.log2(n);
  const { real: twiddleReal, imag: twiddleImag } = getIFFTTwiddles(n);

  for (let i = 0; i < n; i++) {
    const rev = bitReverse(i, levels);
    realOut[rev] = realIn[i];
    imagOut[rev] = imagIn[i];
  }

  for (let size = 2; size <= n; size *= 2) {
    const halfSize = size / 2;
    const step = n / size;
    for (let i = 0; i < n; i += size) {
      for (let j = 0; j < halfSize; j++) {
        const twiddleIdx = j * step;
        const tReal = twiddleReal[twiddleIdx] * realOut[i + j + halfSize] - twiddleImag[twiddleIdx] * imagOut[i + j + halfSize];
        const tImag = twiddleReal[twiddleIdx] * imagOut[i + j + halfSize] + twiddleImag[twiddleIdx] * realOut[i + j + halfSize];
        realOut[i + j + halfSize] = realOut[i + j] - tReal;
        imagOut[i + j + halfSize] = imagOut[i + j] - tImag;
        realOut[i + j] += tReal;
        imagOut[i + j] += tImag;
      }
    }
  }

  for (let i = 0; i < n; i++) {
    realOut[i] /= n;
    imagOut[i] /= n;
  }
}

export type StftResult = { real: Float32Array; imag: Float32Array; numFrames: number; numBins: number };

/** STFT with Hann window; spectra are scaled by 1/sqrt(fftSize) and stored
 * frame-major (spec[frame * numBins + bin]). */
export function stft(signal: Float32Array, fftSize: number, hopSize: number): StftResult {
  const numBins = fftSize / 2 + 1;
  const numFrames = Math.floor((signal.length - fftSize) / hopSize) + 1;
  const scale = 1 / Math.sqrt(fftSize);

  const specReal = new Float32Array(numFrames * numBins);
  const specImag = new Float32Array(numFrames * numBins);
  const window = getHannWindow(fftSize);

  const frameReal = new Float32Array(fftSize);
  const frameImag = new Float32Array(fftSize);

  for (let frame = 0; frame < numFrames; frame++) {
    const offset = frame * hopSize;

    for (let i = 0; i < fftSize; i++) {
      frameReal[i] = (signal[offset + i] || 0) * window[i];
    }

    fft(frameReal, frameImag, frameReal, fftSize);

    for (let k = 0; k < numBins; k++) {
      specReal[frame * numBins + k] = frameReal[k] * scale;
      specImag[frame * numBins + k] = frameImag[k] * scale;
    }
  }

  return { real: specReal, imag: specImag, numFrames, numBins };
}

/** Inverse STFT with Hann window and window-sum normalization; expects
 * frame-major spectra and scales by sqrt(fftSize) (undoing stft's scale). */
export function istft(
  specReal: Float32Array,
  specImag: Float32Array,
  numFrames: number,
  numBins: number,
  fftSize: number,
  hopSize: number,
  length: number,
): Float32Array {
  const scale = Math.sqrt(fftSize);
  const output = new Float32Array(length);
  const windowSum = new Float32Array(length);
  const window = getHannWindow(fftSize);

  const ifftReal = new Float32Array(fftSize);
  const ifftImag = new Float32Array(fftSize);
  const frameReal = new Float32Array(fftSize);
  const frameImag = new Float32Array(fftSize);

  for (let frame = 0; frame < numFrames; frame++) {
    for (let k = 0; k < numBins; k++) {
      frameReal[k] = specReal[frame * numBins + k] * scale;
      frameImag[k] = specImag[frame * numBins + k] * scale;
    }

    for (let k = numBins; k < fftSize; k++) {
      const mirror = fftSize - k;
      if (mirror > 0 && mirror < numBins) {
        frameReal[k] = specReal[frame * numBins + mirror] * scale;
        frameImag[k] = -specImag[frame * numBins + mirror] * scale;
      } else {
        frameReal[k] = 0;
        frameImag[k] = 0;
      }
    }

    ifft(ifftReal, ifftImag, frameReal, frameImag, fftSize);

    const offset = frame * hopSize;
    for (let i = 0; i < fftSize && offset + i < length; i++) {
      const w = window[i];
      output[offset + i] += ifftReal[i] * w;
      windowSum[offset + i] += w * w;
    }
  }

  for (let i = 0; i < length; i++) {
    if (windowSum[i] > 1e-10) {
      output[i] /= windowSum[i];
    }
  }

  return output;
}

/** Reflection padding on both sides (torch.nn.functional.pad "reflect"). */
export function reflectPad(signal: Float32Array, padLeft: number, padRight: number): Float32Array {
  const result = new Float32Array(padLeft + signal.length + padRight);
  result.set(signal, padLeft);

  for (let i = 0; i < padLeft; i++) {
    const idx = Math.min(i + 1, signal.length - 1);
    result[padLeft - 1 - i] = signal[idx];
  }

  for (let i = 0; i < padRight; i++) {
    const idx = Math.max(signal.length - 2 - i, 0);
    result[padLeft + signal.length + i] = signal[idx];
  }

  return result;
}
