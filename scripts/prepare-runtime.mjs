// Fetches the pinned HTDemucs ONNX model and the onnxruntime-web WASM
// runtime into dist/runtime/, so the tool loads both from the site's own
// origin (no CORS, no third-party host at run time). The model is verified
// against its pinned sha256 and split into <=24 MB parts (wrangler serves
// each static file up to 25 MB); the page joins and re-verifies the parts
// against dist/runtime/demucs/manifest.json before creating the session.
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const MODEL = {
  name: "htdemucs_embedded",
  version: "timcsy/demucs-web-onnx@main",
  url: "https://huggingface.co/timcsy/demucs-web-onnx/resolve/main/htdemucs_embedded.onnx",
  sha256: "e5e425c17683f163a472462eb5f5a4ffcd11c31858d57fbd0833b012d8b88077",
  bytes: 180534758,
};
const PART_BYTES = 24 * 1024 * 1024;

const ORT_FILES = [
  "ort-wasm-simd-threaded.wasm",
  "ort-wasm-simd-threaded.mjs",
  "ort-wasm-simd-threaded.jsep.wasm",
  "ort-wasm-simd-threaded.jsep.mjs",
];

const root = process.cwd();
const dist = path.join(root, "dist");
if (!existsSync(dist)) {
  console.log("prepare-runtime: no dist/ folder, nothing to do");
  process.exit(0);
}

function sha256hex(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

async function modelBytes() {
  const cacheDir = path.join(root, ".cache", "model");
  mkdirSync(cacheDir, { recursive: true });
  const cached = path.join(cacheDir, "htdemucs_embedded.onnx");
  if (existsSync(cached) && statSync(cached).size === MODEL.bytes) {
    const buf = readFileSync(cached);
    if (sha256hex(buf) === MODEL.sha256) {
      console.log("prepare-runtime: model reused from .cache");
      return buf;
    }
  }
  console.log(`prepare-runtime: downloading ${MODEL.url}`);
  const res = await fetch(MODEL.url, { redirect: "follow" });
  if (!res.ok) throw new Error(`model download failed: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(cached, buf);
  return buf;
}

const bytes = await modelBytes();
if (bytes.byteLength !== MODEL.bytes) {
  throw new Error(`model size mismatch: got ${bytes.byteLength}, pinned ${MODEL.bytes}`);
}
const digest = sha256hex(bytes);
if (digest !== MODEL.sha256) {
  throw new Error(`model sha256 mismatch: got ${digest}, pinned ${MODEL.sha256}`);
}

const demucsOut = path.join(dist, "runtime", "demucs");
mkdirSync(demucsOut, { recursive: true });
const parts = [];
for (let at = 0, index = 0; at < bytes.byteLength; at += PART_BYTES, index += 1) {
  const slice = bytes.subarray(at, Math.min(at + PART_BYTES, bytes.byteLength));
  const file = `part-${String(index).padStart(3, "0")}.bin`;
  writeFileSync(path.join(demucsOut, file), slice);
  parts.push({ file, bytes: slice.byteLength });
}
writeFileSync(
  path.join(demucsOut, "manifest.json"),
  JSON.stringify({ name: MODEL.name, version: MODEL.version, totalBytes: bytes.byteLength, sha256: MODEL.sha256, parts }, null, 2),
);
console.log(`prepare-runtime: model written as ${parts.length} parts (${(bytes.byteLength / 1048576).toFixed(1)} MB)`);

const ortDist = path.join(root, "node_modules", "onnxruntime-web", "dist");
const ortOut = path.join(dist, "runtime", "ort");
mkdirSync(ortOut, { recursive: true });
for (const file of ORT_FILES) {
  const from = path.join(ortDist, file);
  if (!existsSync(from)) throw new Error(`onnxruntime-web runtime file missing: ${file}`);
  copyFileSync(from, path.join(ortOut, file));
}
console.log(`prepare-runtime: onnxruntime-web runtime copied (${ORT_FILES.length} files)`);
