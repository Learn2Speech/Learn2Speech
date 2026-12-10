// Copies MediaPipe's body-tracker code (JavaScript + WebAssembly) from node_modules into public/mediapipe,
// so the site serves it itself and the browser never loads code from another site (see the CSP in
// next.config.ts). Runs before `npm run dev` and `npm run build`. The copied files are git-ignored;
// the model file next to them (pose_landmarker_lite.task, from Google's MediaPipe model page) is committed.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(root, "node_modules", "@mediapipe", "tasks-vision", "wasm");
const to = join(root, "public", "mediapipe");
mkdirSync(to, { recursive: true });
for (const name of ["vision_wasm_internal.js", "vision_wasm_internal.wasm", "vision_wasm_module_internal.js", "vision_wasm_module_internal.wasm"]) {
  copyFileSync(join(from, name), join(to, name));
}
console.log("MediaPipe files copied to public/mediapipe");
