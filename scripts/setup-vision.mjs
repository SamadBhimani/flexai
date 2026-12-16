import { mkdir, writeFile, readFile, copyFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const root = path.join(app, "frontend/public/vision");
await mkdir(path.join(root, "wasm"), { recursive: true });
const version = "0.10.22-rc.20250304";
async function download(file, url) {
  try {
    await access(path.join(root, file));
    console.log(`Using existing ${file}`);
    return;
  } catch {}
  const response = await fetch(url);
  if (!response.ok)
    throw Error(`Download failed: ${file} (${response.status})`);
  await writeFile(
    path.join(root, file),
    Buffer.from(await response.arrayBuffer()),
  );
  console.log(`Downloaded ${file}`);
}
for (const file of [
  "vision_bundle.mjs",
  "wasm/vision_wasm_internal.js",
  "wasm/vision_wasm_internal.wasm",
  "wasm/vision_wasm_nosimd_internal.js",
  "wasm/vision_wasm_nosimd_internal.wasm",
])
  await download(
    file,
    `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${version}/${file}`,
  );
for (const kind of ["lite", "heavy"])
  await download(
    `pose_landmarker_${kind}.task`,
    `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_${kind}/float16/1/pose_landmarker_${kind}.task`,
  );
const ortRoot = path.join(app, "frontend/node_modules/onnxruntime-web");
const ort = JSON.parse(
  await readFile(path.join(ortRoot, "package.json"), "utf8"),
);
if (ort.version !== "1.31.1")
  throw Error(
    "Install the locked frontend dependencies (npm ci) before preparing model assets.",
  );
await mkdir(path.join(root, "ort"), { recursive: true });
for (const file of [
  "ort.wasm.min.mjs",
  "ort-wasm-simd-threaded.mjs",
  "ort-wasm-simd-threaded.wasm",
])
  await copyFile(
    path.join(ortRoot, "dist", file),
    path.join(root, "ort", file),
  );
try {
  await access(path.join(root, "classifier/skelgym.onnx"));
} catch {
  throw Error(
    "The bundled SkelGym classifier is missing. See docs/FORM_TRACKING.md for the pinned conversion procedure.",
  );
}
console.log(
  "Local pose and exercise-classification assets are ready. Footage is not uploaded.",
);
