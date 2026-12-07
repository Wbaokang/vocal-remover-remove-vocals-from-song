// Loads the HTDemucs ONNX model from the site's own origin. The build
// (scripts/prepare-runtime.mjs) downloads the pinned model once and writes it
// under dist/runtime/demucs/ as <=24 MB parts plus a manifest; here the parts
// stream in with progress, are kept in the Cache API for the next visit, and
// are joined into the single buffer the inference session takes.

export type ModelManifest = {
  name: string;
  version: string;
  totalBytes: number;
  sha256: string;
  parts: { file: string; bytes: number }[];
};

const BASE = "/runtime/demucs";
const CACHE = "vocal-remover-model-v2";

let cached: Promise<Uint8Array> | null = null;

async function fetchPart(url: string): Promise<ArrayBuffer> {
  try {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(url);
    if (hit) return await hit.arrayBuffer();
    const res = await fetch(url);
    if (!res.ok) throw new Error(`model part ${res.status}`);
    const clone = res.clone();
    const buf = await res.arrayBuffer();
    // A part the cache refuses (quota) still serves this run.
    cache.put(url, clone).catch(() => undefined);
    return buf;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("model part")) throw error;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`model part ${res.status}`);
    return res.arrayBuffer();
  }
}

/** The model bytes, downloaded once per browser. `onProgress(loaded, total)`
 * reports joined bytes so the page can draw the one-time download. */
export function loadModelBytes(onProgress?: (loaded: number, total: number) => void): Promise<Uint8Array> {
  if (cached) return cached;
  cached = (async () => {
    const manifestRes = await fetch(`${BASE}/manifest.json`);
    if (!manifestRes.ok) throw new Error(`model manifest ${manifestRes.status}`);
    const manifest = (await manifestRes.json()) as ModelManifest;
    const total = manifest.totalBytes;
    let loaded = 0;
    const parts: Uint8Array[] = [];
    // Sequential keeps peak memory at one part plus the joined buffer.
    for (const part of manifest.parts) {
      const buf = await fetchPart(`${BASE}/${part.file}`);
      parts.push(new Uint8Array(buf));
      loaded += buf.byteLength;
      onProgress?.(loaded, total);
    }
    const joined = new Uint8Array(loaded);
    let at = 0;
    for (const p of parts) {
      joined.set(p, at);
      at += p.byteLength;
    }
    if (joined.byteLength !== total) throw new Error("model size mismatch");
    const digest = await crypto.subtle.digest("SHA-256", joined);
    const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
    if (hex !== manifest.sha256) throw new Error("model checksum mismatch");
    return joined;
  })();
  cached.catch(() => {
    cached = null; // a failed load may be retried
  });
  return cached;
}
